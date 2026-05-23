import fs   from 'fs';
import path from 'path';

/**
 * Ensures a directory exists, creating it (and any parents) if it does not.
 */
export function ensureDirectoryExists(dirPath: string): void {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
    console.log(`[FileUtils] Created directory: ${dirPath}`);
  }
}

/**
 * Returns true when a file exists at the given absolute path.
 */
export function fileExists(filePath: string): boolean {
  return fs.existsSync(filePath);
}

/**
 * Returns the file size in bytes. Returns -1 if the file does not exist.
 */
export function getFileSize(filePath: string): number {
  if (!fs.existsSync(filePath)) return -1;
  return fs.statSync(filePath).size;
}

/**
 * Lists all filenames (not full paths) inside a directory.
 * Returns an empty array when the directory does not exist.
 */
export function listFilesInDirectory(dirPath: string): string[] {
  if (!fs.existsSync(dirPath)) return [];
  return fs.readdirSync(dirPath).filter((f) => {
    const fullPath = path.join(dirPath, f);
    return fs.statSync(fullPath).isFile();
  });
}

/**
 * Removes all files inside a directory without deleting the directory itself.
 * Safe to call even when the directory is empty.
 */
export function cleanDirectory(dirPath: string): void {
  if (!fs.existsSync(dirPath)) return;

  const entries = fs.readdirSync(dirPath);
  for (const entry of entries) {
    const fullPath = path.join(dirPath, entry);
    const stat = fs.statSync(fullPath);
    if (stat.isFile()) {
      fs.unlinkSync(fullPath);
    } else if (stat.isDirectory()) {
      fs.rmSync(fullPath, { recursive: true, force: true });
    }
  }
  console.log(`[FileUtils] Cleaned directory: ${dirPath}`);
}

/**
 * Saves a Playwright Download object to disk.
 * Waits for the download to complete before saving.
 *
 * @param download  Playwright Download object from waitForEvent('download')
 * @param destDir   Target directory (created automatically if absent)
 * @param fileName  Optional override for the filename; uses suggestedFilename() by default
 * @returns Absolute path of the saved file
 */
export async function saveDownload(
  download: import('@playwright/test').Download,
  destDir: string,
  fileName?: string,
): Promise<string> {
  ensureDirectoryExists(destDir);

  const suggestedName = fileName ?? download.suggestedFilename();
  const destPath = path.join(destDir, suggestedName);

  await download.saveAs(destPath);
  console.log(`[FileUtils] Saved download → ${destPath} (${getFileSize(destPath)} bytes)`);
  return destPath;
}

/**
 * Validates that every filename in `expectedNames` is present inside `dirPath`.
 * Returns a report object with pass/fail details for each expected file.
 */
export function validateDownloadedFiles(
  dirPath: string,
  expectedNames: string[],
): { passed: boolean; details: Record<string, boolean> } {
  const actualFiles = listFilesInDirectory(dirPath);
  const details: Record<string, boolean> = {};

  for (const name of expectedNames) {
    details[name] = actualFiles.some((f) => f.includes(name) || f === name);
  }

  const passed = Object.values(details).every(Boolean);
  return { passed, details };
}

/**
 * Creates a minimal valid CSV file at the specified path.
 * Used to generate test data programmatically when the file is absent.
 */
export function createSampleCsv(filePath: string): void {
  const content = [
    'id,name,email,role',
    '1,Alice Johnson,alice@example.com,Admin',
    '2,Bob Smith,bob@example.com,Developer',
    '3,Carol White,carol@example.com,QA Engineer',
    '4,David Brown,david@example.com,Designer',
    '5,Eve Davis,eve@example.com,Product Manager',
  ].join('\n');

  ensureDirectoryExists(path.dirname(filePath));
  fs.writeFileSync(filePath, content, 'utf8');
  console.log(`[FileUtils] Created sample CSV → ${filePath}`);
}

/**
 * Creates a minimal 1×1 white PNG at the specified path using raw bytes.
 * Avoids any third-party image library dependency.
 */
export function createSamplePng(filePath: string): void {
  // Smallest valid 1×1 white PNG (67 bytes)
  const pngBytes = Buffer.from(
    '89504e470d0a1a0a0000000d49484452000000010000000108020000009001' +
    '2e00000000c4944415408d76360f8cf0000000200019e221bc00000000049454e44ae426082',
    'hex',
  );
  ensureDirectoryExists(path.dirname(filePath));
  fs.writeFileSync(filePath, pngBytes);
  console.log(`[FileUtils] Created sample PNG → ${filePath}`);
}

/**
 * Creates a minimal valid PDF at the specified path.
 * The PDF renders a single page with "Sample PDF" text.
 * Avoids any third-party PDF library dependency.
 */
export function createSamplePdf(filePath: string): void {
  const content =
    '%PDF-1.4\n' +
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n' +
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n' +
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792]\n' +
    '   /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n' +
    '4 0 obj\n<< /Length 44 >>\nstream\n' +
    'BT /F1 24 Tf 100 700 Td (Sample PDF) Tj ET\n' +
    'endstream\nendobj\n' +
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n' +
    'xref\n0 6\n' +
    '0000000000 65535 f \n' +
    '0000000009 00000 n \n' +
    '0000000058 00000 n \n' +
    '0000000115 00000 n \n' +
    '0000000266 00000 n \n' +
    '0000000360 00000 n \n' +
    'trailer\n<< /Size 6 /Root 1 0 R >>\n' +
    'startxref\n441\n%%EOF\n';

  ensureDirectoryExists(path.dirname(filePath));
  fs.writeFileSync(filePath, content, 'utf8');
  console.log(`[FileUtils] Created sample PDF → ${filePath}`);
}
