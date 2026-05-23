import path from 'path';

// ─── Application URLs ──────────────────────────────────────────────────────────
export const BASE_URL = 'https://www.file.io';

/**
 * file.io is now powered by LimeWire.
 * After a successful upload on file.io, the browser redirects here.
 * All post-upload interactions (Add Files, Download All) happen on this domain.
 */
export const LIMEWIRE_BASE_URL = 'https://limewire.com';

// ─── Filesystem Paths ──────────────────────────────────────────────────────────
export const ROOT_DIR        = path.resolve(__dirname, '..');
export const TEST_DATA_DIR   = path.join(ROOT_DIR, 'test-data');
export const DOWNLOADS_DIR   = path.join(ROOT_DIR, 'downloads');
export const SCREENSHOTS_DIR = path.join(ROOT_DIR, 'screenshots');

// ─── Test Data File Names ──────────────────────────────────────────────────────
export const CSV_FILE_NAME = 'sample.csv';
export const PNG_FILE_NAME = 'sample.png';
export const PDF_FILE_NAME = 'sample.pdf';

// ─── Absolute Test Data Paths ──────────────────────────────────────────────────
export const CSV_FILE_PATH = path.join(TEST_DATA_DIR, CSV_FILE_NAME);
export const PNG_FILE_PATH = path.join(TEST_DATA_DIR, PNG_FILE_NAME);
export const PDF_FILE_PATH = path.join(TEST_DATA_DIR, PDF_FILE_NAME);

// ─── Timeouts (ms) ────────────────────────────────────────────────────────────
export const UPLOAD_TIMEOUT   = 30_000;
export const DOWNLOAD_TIMEOUT = 60_000;
export const NETWORK_IDLE_TIMEOUT = 10_000;

// ─── Expected Upload State ─────────────────────────────────────────────────────
export const EXPECTED_UPLOAD_COUNT = 3;

// ─── Download Zip Filename Hint ────────────────────────────────────────────────
// file.io bundles multiple files into a zip when downloading all
export const EXPECTED_DOWNLOAD_EXTENSION = '.zip';
