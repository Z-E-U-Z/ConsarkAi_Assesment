import { test, expect } from '@playwright/test';
import path from 'path';
import { FileIoPage } from '../pages/fileio.page';
import {
  ensureDirectoryExists,
  fileExists,
  getFileSize,
  cleanDirectory,
  createSampleCsv,
  createSamplePng,
  createSamplePdf,
} from '../utils/fileUtils';
import {
  CSV_FILE_PATH,
  PNG_FILE_PATH,
  PDF_FILE_PATH,
  CSV_FILE_NAME,
  PNG_FILE_NAME,
  PDF_FILE_NAME,
  DOWNLOADS_DIR,
  TEST_DATA_DIR,
} from '../utils/constants';

// ─── Global Setup ─────────────────────────────────────────────────────────────
//
// Run once before the entire suite to ensure test data and output directories
// are ready. Files are generated programmatically so no manual setup is needed.
// ─────────────────────────────────────────────────────────────────────────────

test.beforeAll(async () => {
  console.log('\n[Suite Setup] Preparing test data and directories…');

  ensureDirectoryExists(TEST_DATA_DIR);
  ensureDirectoryExists(DOWNLOADS_DIR);
  ensureDirectoryExists(path.join(process.cwd(), 'screenshots'));

  // Create test files if absent
  if (!fileExists(CSV_FILE_PATH)) createSampleCsv(CSV_FILE_PATH);
  if (!fileExists(PNG_FILE_PATH)) createSamplePng(PNG_FILE_PATH);
  if (!fileExists(PDF_FILE_PATH)) createSamplePdf(PDF_FILE_PATH);

  // Validate all test files are present and non-empty
  for (const [name, fp] of [
    [CSV_FILE_NAME, CSV_FILE_PATH],
    [PNG_FILE_NAME, PNG_FILE_PATH],
    [PDF_FILE_NAME, PDF_FILE_PATH],
  ] as [string, string][]) {
    if (!fileExists(fp)) throw new Error(`Test data missing: ${fp}`);
    console.log(`[Suite Setup] ✓ ${name} (${getFileSize(fp)} bytes)`);
  }

  // Start each run with a clean downloads folder
  cleanDirectory(DOWNLOADS_DIR);
  console.log('[Suite Setup] Downloads folder cleaned.\n');
});

// ─── Suite ────────────────────────────────────────────────────────────────────
//
// NOTE: file.io is now powered by LimeWire. After a successful upload on
// file.io, the browser is automatically redirected to https://limewire.com
// where the sharing UI (file list, Add Files, Download All) lives.
// ─────────────────────────────────────────────────────────────────────────────

test.describe('File.io (powered by LimeWire) — Upload and Download Automation', () => {

  // ─── Scenario 1 ─────────────────────────────────────────────────────────────
  test(
    'Scenario 1: Verify CSV file uploads successfully and page redirects to LimeWire',
    async ({ page }) => {
      const fileIo = new FileIoPage(page);

      // Step 1 – Open the application
      await test.step('Open File.io application', async () => {
        await fileIo.openApplication();

        const title = await fileIo.getPageTitle();
        expect(title).toContain('file.io');
        console.log(`[Test] Initial page title: "${title}"`);
      });

      // Step 2 – Upload CSV (triggers redirect to limewire.com)
      await test.step('Upload CSV via the main upload input', async () => {
        await fileIo.uploadCSV(CSV_FILE_PATH);
      });

      // Step 3 – Verify we are now on limewire and the file name is visible
      await test.step('Verify upload success and CSV filename visible on LimeWire', async () => {
        const url = await fileIo.getCurrentUrl();
        expect(url).toContain('limewire.com');
        console.log(`[Test] Redirected to: ${url.slice(0, 80)}`);

        await fileIo.verifyUploadSuccess();
        await fileIo.verifyFileInList(CSV_FILE_NAME);
      });

      // Evidence screenshot
      await test.step('Capture post-upload screenshot', async () => {
        await fileIo.takeScreenshot('scenario1-csv-uploaded');
      });
    },
  );

  // ─── Scenario 2 ─────────────────────────────────────────────────────────────
  test(
    'Scenario 2: Verify PNG and PDF upload via the Add Files menu on LimeWire',
    async ({ page }) => {
      const fileIo = new FileIoPage(page);

      // Prerequisite – upload the initial CSV to land on the LimeWire sharing page
      await test.step('Upload prerequisite CSV file and land on LimeWire', async () => {
        await fileIo.openApplication();
        await fileIo.uploadCSV(CSV_FILE_PATH);

        const url = await fileIo.getCurrentUrl();
        expect(url).toContain('limewire.com');

        await fileIo.verifyUploadSuccess();
        await fileIo.verifyFileInList(CSV_FILE_NAME);
      });

      // Step 1+2 – Open three-dot menu → click "Add Files" → upload PNG + PDF
      // uploadAdditionalFiles() handles the full flow atomically to prevent
      // the menu from closing between steps.
      await test.step('Open three-dot menu, click Add Files, and upload PNG + PDF', async () => {
        await fileIo.uploadAdditionalFiles(PNG_FILE_PATH, PDF_FILE_PATH);
      });

      // Step 3 – Verify all three files are present on the sharing page
      await test.step('Verify PNG and PDF appear in the file list', async () => {
        await fileIo.verifyUploadSuccess();
        await fileIo.verifyFileInList(PNG_FILE_NAME);
        await fileIo.verifyFileInList(PDF_FILE_NAME);
      });

      // Evidence screenshot
      await test.step('Capture post-upload screenshot', async () => {
        await fileIo.takeScreenshot('scenario2-additional-files-uploaded');
      });
    },
  );

  // ─── Scenario 3 ─────────────────────────────────────────────────────────────
  test(
    'Scenario 3: Verify CSV, image, and PDF upload with successful download validation',
    async ({ page }) => {
      const fileIo = new FileIoPage(page);
      let downloadedFilePath: string;

      // Prerequisite – upload all three files
      await test.step('Upload CSV then add PNG and PDF as prerequisites', async () => {
        await fileIo.openApplication();
        await fileIo.uploadCSV(CSV_FILE_PATH);

        const url = await fileIo.getCurrentUrl();
        expect(url).toContain('limewire.com');

        await fileIo.verifyUploadSuccess();
        await fileIo.uploadAdditionalFiles(PNG_FILE_PATH, PDF_FILE_PATH);
        await fileIo.verifyUploadSuccess();
      });

      // Step 1 – Click "Download All" and capture the download
      await test.step('Click Download All and wait for download to complete', async () => {
        downloadedFilePath = await fileIo.downloadFiles();
        console.log(`[Test] Downloaded file: ${path.basename(downloadedFilePath)}`);
      });

      // Step 2 – Verify file exists on disk and is non-empty
      await test.step('Verify downloaded file exists on disk and is non-empty', async () => {
        await fileIo.verifyDownloadedFile(downloadedFilePath);
      });

      // Step 3 – Validate downloaded filename
      await test.step('Validate downloaded file has expected archive extension', async () => {
        const filename = path.basename(downloadedFilePath);
        console.log(`[Test] Downloaded filename: "${filename}"`);

        // LimeWire bundles multiple files into a zip archive
        const isArchive =
          filename.endsWith('.zip') ||
          filename.endsWith('.tar.gz') ||
          filename.endsWith('.gz');

        expect(
          isArchive,
          `Expected a zip/tar archive, got: "${filename}"`,
        ).toBe(true);
      });

      // Evidence screenshot
      await test.step('Capture post-download screenshot', async () => {
        await fileIo.takeScreenshot('scenario3-download-complete');
      });
    },
  );

  // ─── Full End-to-End Smoke Test ───────────────────────────────────────────────
  test(
    'E2E: Full CSV → PNG → PDF upload workflow with Download All validation',
    async ({ page }) => {
      const fileIo = new FileIoPage(page);

      // 1. Open the application
      await fileIo.openApplication();
      const initialTitle = await fileIo.getPageTitle();
      expect(initialTitle).toBeTruthy();
      console.log('[E2E] Application opened. Title:', initialTitle);

      // 2. Upload CSV — triggers redirect to limewire.com
      await fileIo.uploadCSV(CSV_FILE_PATH);
      expect(await fileIo.getCurrentUrl()).toContain('limewire.com');
      await fileIo.verifyUploadSuccess();
      await fileIo.verifyFileInList(CSV_FILE_NAME);
      console.log('[E2E] CSV uploaded and verified. ✓');

      // 3. Upload PNG + PDF via the three-dot menu → Add Files
      await fileIo.uploadAdditionalFiles(PNG_FILE_PATH, PDF_FILE_PATH);
      await fileIo.verifyFileInList(PNG_FILE_NAME);
      await fileIo.verifyFileInList(PDF_FILE_NAME);
      console.log('[E2E] PNG and PDF uploaded and verified. ✓');

      // 4. Download all files
      const downloadedPath = await fileIo.downloadFiles();
      await fileIo.verifyDownloadedFile(downloadedPath);
      console.log('[E2E] Download completed and verified on disk. ✓');

      // 5. Assert the downloaded file is an archive
      const filename = path.basename(downloadedPath);
      expect(
        filename.endsWith('.zip') || filename.endsWith('.tar.gz') || filename.endsWith('.gz'),
        `Expected archive, got: "${filename}"`,
      ).toBe(true);
      console.log(`[E2E] Archive "${filename}" validated. ✓`);

      await fileIo.takeScreenshot('e2e-complete');
      console.log('[E2E] End-to-end workflow PASSED. ✓');
    },
  );
});
