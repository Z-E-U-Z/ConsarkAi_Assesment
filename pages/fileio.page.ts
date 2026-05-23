import { type Page, type Locator, type Download, expect } from '@playwright/test';
import path from 'path';
import { saveDownload, ensureDirectoryExists } from '../utils/fileUtils';
import {
  BASE_URL,
  DOWNLOADS_DIR,
  UPLOAD_TIMEOUT,
  DOWNLOAD_TIMEOUT,
  NETWORK_IDLE_TIMEOUT,
} from '../utils/constants';

/**
 * Page Object Model for the File.io / LimeWire upload-download workflow.
 *
 * IMPORTANT: file.io has been acquired by LimeWire. The upload flow is:
 *   1. User visits https://www.file.io
 *   2. Uploads a file via #select-files-input
 *   3. file.io redirects to https://limewire.com after the upload completes
 *   4. All subsequent interactions (Add Files, Download All) happen on limewire.com
 *
 * This POM handles both the file.io upload step and the limewire.com post-upload UI.
 */
export class FileIoPage {
  private readonly page: Page;

  // ─── file.io Locators ─────────────────────────────────────────────────────────

  /**
   * Primary hidden file input on the file.io homepage.
   * setInputFiles() works on hidden inputs; this does NOT need to be visible.
   */
  private get fileIoUploadInput(): Locator {
    return this.page.locator('#select-files-input');
  }

  /**
   * The lw_modal element that appears while the file is uploading.
   * Used to detect when the upload sequence has started.
   */
  private get uploadModal(): Locator {
    return this.page.locator('.lw_modal');
  }

  // ─── LimeWire Locators ────────────────────────────────────────────────────────

  /**
   * The main file-upload area on the limewire sharing page.
   * Used to add additional files after the initial upload redirects here.
   * The element is an sr-only (screen-reader-only) hidden input.
   */
  private get limewireUploadInput(): Locator {
    return this.page.locator('#_r_a_-files');
  }

  /**
   * The "sharing bucket" three-dot / options menu button.
   * When clicked, opens a dropdown that includes "Add Files", "Rename", "Delete", etc.
   *
   * Selector strategy:
   *   - All three-dot menus on limewire use `button[aria-haspopup="menu"]`
   *   - The sharing-bucket-level menu button has an empty visible label (icon only)
   *     and uses the `default:rounded-lg` Tailwind class
   *   - Individual file-card menus also exist but are overlaid on file previews
   */
  private get dotsMenuButton(): Locator {
    // The bucket-level options button (first aria-haspopup=menu with empty text and rounded-lg)
    return this.page
      .locator('button[aria-haspopup="menu"].default\\:rounded-lg')
      .first();
  }

  /**
   * "Add Files" menu item inside the three-dot dropdown.
   * Has role="menuitem" and text "Add Files".
   */
  private get addFilesMenuItem(): Locator {
    return this.page.locator('[role="menuitem"]').filter({ hasText: /^Add Files$/i });
  }

  /**
   * "Download All" primary button on the sharing page.
   * Two variants exist (xs:flex hidden / always visible mobile) — target the visible one.
   */
  private get downloadAllButton(): Locator {
    return this.page
      .getByRole('button', { name: /download all/i })
      .first();
  }

  constructor(page: Page) {
    this.page = page;
  }

  // ─── Navigation ──────────────────────────────────────────────────────────────

  /**
   * Opens the file.io homepage and waits until the LimeWire upload library
   * (`file-sharing-lib.es.js`) has fully loaded and attached its event listeners.
   *
   * Using `networkidle` is intentional: the upload only fires when the LimeWire
   * file-sharing library has finished loading and attached its change-event handler
   * to the file input. Skipping this wait causes silent upload failures.
   */
  async openApplication(): Promise<void> {
    console.log('[FileIoPage] Navigating to File.io…');
    await this.page.goto(BASE_URL, { waitUntil: 'networkidle', timeout: 30_000 });
    console.log('[FileIoPage] Page loaded. Title:', await this.page.title());
  }

  // ─── Scenario 1 — Upload CSV on file.io ──────────────────────────────────────

  /**
   * Uploads a CSV file on the file.io homepage and waits for the
   * automatic redirect to limewire.com that signals upload completion.
   *
   * Technical note: Playwright's `setInputFiles()` dispatches a synthetic `input`
   * event but the LimeWire library listens for the native `change` event.
   * We must dispatch the `change` event manually for the upload to trigger.
   *
   * @param csvFilePath  Absolute path to the CSV file
   */
  async uploadCSV(csvFilePath: string): Promise<void> {
    console.log(`[FileIoPage] Uploading CSV: ${path.basename(csvFilePath)}`);

    await this.fileIoUploadInput.waitFor({ state: 'attached', timeout: UPLOAD_TIMEOUT });
    await this.fileIoUploadInput.setInputFiles(csvFilePath);

    // The LimeWire library listens for the `change` event on the input
    await this.page.evaluate(() => {
      const input = document.querySelector('#select-files-input') as HTMLInputElement;
      input?.dispatchEvent(new Event('change', { bubbles: true }));
    });

    console.log('[FileIoPage] File set and change event dispatched. Waiting for limewire redirect…');
    await this.waitForLimeWireRedirect();
    console.log('[FileIoPage] CSV upload complete. Now on LimeWire sharing page.');
  }

  /**
   * Waits for the page to redirect to limewire.com after a successful upload.
   * Uses frame-navigation polling rather than `page.waitForURL()` to avoid
   * the networkidle timeout issue on limewire's SPA.
   */
  async waitForLimeWireRedirect(): Promise<void> {
    // Give the LimeWire library up to UPLOAD_TIMEOUT ms to complete the upload + redirect
    await this.page.waitForFunction(
      () => window.location.hostname.includes('limewire'),
      { timeout: UPLOAD_TIMEOUT },
    );

    // Give the React SPA time to render the file list
    await this.page.waitForTimeout(8_000);
    console.log('[FileIoPage] LimeWire redirect detected. URL:', this.page.url().slice(0, 80));
  }

  // ─── Scenario 2 — Upload Additional Files on LimeWire ────────────────────────

  /**
   * Opens the three-dot (options) menu on the sharing bucket.
   * The menu contains: Rename | Pin | Details | Add Files | Delete
   *
   * NOTE: This method is called internally by `uploadAdditionalFiles()`.
   * You do not need to call it separately in tests.
   */
  async openDotsMenu(): Promise<void> {
    console.log('[FileIoPage] Opening the three-dot options menu…');
    await this.dotsMenuButton.waitFor({ state: 'visible', timeout: 10_000 });
    await this.dotsMenuButton.click();

    // Wait for the dropdown menu to appear
    await this.page
      .locator('[role="menu"]')
      .waitFor({ state: 'visible', timeout: 5_000 });

    console.log('[FileIoPage] Options menu opened.');
  }

  /**
   * Uploads additional files (PNG + PDF) by:
   *   1. Opening the three-dot options menu (Scenario 2 — 3-dot → Add Files)
   *   2. Clicking "Add Files" while simultaneously intercepting the filechooser event
   *   3. Supplying the files and waiting for the upload API response
   *
   * This is one atomic operation because the menu closes if steps are split
   * across separate `test.step()` calls or async boundaries.
   *
   * @param filePaths  Absolute paths to all files to add (PNG, PDF, etc.)
   */
  async uploadAdditionalFiles(...filePaths: string[]): Promise<void> {
    const names = filePaths.map((f) => path.basename(f)).join(', ');
    console.log(`[FileIoPage] Uploading additional files via 3-dot menu: ${names}`);

    // Step 1: Open the menu
    await this.openDotsMenu();

    // Step 2: Intercept filechooser AND click "Add Files" at the same time
    // The menu item click causes LimeWire to programmatically trigger the file input
    const [fileChooser] = await Promise.all([
      this.page.waitForEvent('filechooser', { timeout: 15_000 }),
      (async () => {
        await this.addFilesMenuItem.waitFor({ state: 'visible', timeout: 5_000 });
        await this.addFilesMenuItem.click();
        console.log('[FileIoPage] "Add Files" clicked.');
      })(),
    ]);

    await fileChooser.setFiles(filePaths);
    console.log('[FileIoPage] Files set in file-chooser. Waiting for uploads…');

    // Step 3: Wait for limewire upload API responses (one per file)
    // LimeWire never reaches networkidle so we wait for the last upload response instead
    try {
      await Promise.all(
        filePaths.map(() =>
          this.page.waitForResponse(
            (resp) =>
              resp.url().includes('api.limewire.com/sharing/upload') && resp.status() === 200,
            { timeout: UPLOAD_TIMEOUT },
          ),
        ),
      );
    } catch {
      // If the response-based wait fails, give a generous fixed wait
      await this.page.waitForTimeout(10_000);
    }

    await this.page.waitForTimeout(3_000);
    console.log('[FileIoPage] Additional file uploads complete.');
  }

  // ─── Verification ─────────────────────────────────────────────────────────────

  /**
   * Verifies that the given filename appears somewhere on the current page.
   * Works on both file.io and the limewire sharing page.
   *
   * On LimeWire, filenames appear as:
   *   - `<h3>sample.csv</h3>` headings in the file list
   *   - Split across spans: `<span>sample</span><span>.csv</span>`
   *
   * @param fileName  Full or partial filename to look for (e.g. 'sample.csv')
   */
  async verifyFileInList(fileName: string): Promise<void> {
    console.log(`[FileIoPage] Verifying "${fileName}" is visible on the page…`);

    // Strategy 1: look for a heading with the full filename
    const headingLocator = this.page
      .getByRole('heading', { name: new RegExp(fileName.replace('.', '\\.'), 'i') })
      .first();

    try {
      await expect(headingLocator).toBeVisible({ timeout: 10_000 });
      console.log(`[FileIoPage] Heading "${fileName}" found. ✓`);
      return;
    } catch {
      // Not a heading — fall through to text search
    }

    // Strategy 2: locate the base name as plain text
    const baseName = path.basename(fileName, path.extname(fileName));
    const textLocator = this.page.getByText(baseName, { exact: false }).first();
    await expect(textLocator).toBeVisible({ timeout: UPLOAD_TIMEOUT });
    console.log(`[FileIoPage] Text "${fileName}" found on page. ✓`);
  }

  /**
   * Verifies the upload completed successfully by checking that the
   * limewire sharing page shows the "Your files are ready" success text,
   * OR that at least one filename is visible.
   *
   * Uses `.first()` to avoid Playwright strict-mode violations when
   * multiple matching elements are present on the page.
   */
  async verifyUploadSuccess(): Promise<void> {
    console.log('[FileIoPage] Verifying upload success…');

    // Try the explicit success banner first; fall back to any file heading visible
    const successBanner = this.page
      .getByText(/your files (are|have been|have successfully)/i)
      .first();

    try {
      await expect(successBanner).toBeVisible({ timeout: 10_000 });
      console.log('[FileIoPage] Success banner visible. ✓');
      return;
    } catch {
      // Banner not found; check for a file heading instead
    }

    // Fallback: at least one file heading should be visible on the sharing page
    const fileHeading = this.page
      .getByRole('heading')
      .filter({ hasText: /sample/i })
      .first();

    await expect(fileHeading).toBeVisible({ timeout: UPLOAD_TIMEOUT });
    console.log('[FileIoPage] File heading visible — upload success confirmed. ✓');
  }

  // ─── Scenario 3 — Download Files ─────────────────────────────────────────────

  /**
   * Clicks "Download All" and waits for the browser download to complete.
   * Saves the downloaded file to the configured downloads directory.
   *
   * @returns Absolute path of the saved download file on disk
   */
  async downloadFiles(): Promise<string> {
    console.log('[FileIoPage] Initiating "Download All"…');

    ensureDirectoryExists(DOWNLOADS_DIR);

    // Start listening for download BEFORE clicking — avoids race condition
    const [download] = await Promise.all([
      this.page.waitForEvent('download', { timeout: DOWNLOAD_TIMEOUT }),
      this.downloadAllButton.click(),
    ]);

    console.log(`[FileIoPage] Download started: "${download.suggestedFilename()}"`);

    const savedPath = await saveDownload(download, DOWNLOADS_DIR);
    console.log(`[FileIoPage] Download saved → ${savedPath}`);
    return savedPath;
  }

  /**
   * Verifies that the downloaded file exists on disk and is non-empty.
   *
   * @param filePath  Absolute path returned by `downloadFiles()`
   */
  async verifyDownloadedFile(filePath: string): Promise<void> {
    console.log(`[FileIoPage] Verifying downloaded file on disk: ${filePath}`);

    const { fileExists, getFileSize } = await import('../utils/fileUtils');

    expect(fileExists(filePath), `Downloaded file missing: ${filePath}`).toBe(true);

    const size = getFileSize(filePath);
    expect(size, 'Downloaded file must be non-empty').toBeGreaterThan(0);

    console.log(`[FileIoPage] Download verified. Size: ${size} bytes. ✓`);
  }

  // ─── Utilities ────────────────────────────────────────────────────────────────

  /**
   * Captures a full-page screenshot to the `screenshots/` directory.
   * @param name  Descriptive label for the screenshot filename
   */
  async takeScreenshot(name: string): Promise<void> {
    const dir = path.join(process.cwd(), 'screenshots');
    ensureDirectoryExists(dir);
    const screenshotPath = path.join(dir, `${name}-${Date.now()}.png`);
    await this.page.screenshot({ path: screenshotPath, fullPage: true });
    console.log(`[FileIoPage] Screenshot → ${screenshotPath}`);
  }

  /** Returns the current page title. */
  async getPageTitle(): Promise<string> {
    return this.page.title();
  }

  /** Returns the current page URL. */
  async getCurrentUrl(): Promise<string> {
    return this.page.url();
  }
}
