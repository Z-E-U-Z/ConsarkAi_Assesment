# File.io — Playwright Automation Framework

end-to-end automation framework built with **Playwright** and **TypeScript** targeting the [File.io](https://www.file.io) file-upload and download service.

---

## Project Overview

This framework automates and validates the complete File.io upload/download workflow across three scenarios:

| Scenario | Description |
|---|---|
| **Scenario 1** | Upload a `.csv` file via the main drop zone and verify success |
| **Scenario 2** | Upload an image (`.png`) and a PDF (`.pdf`) via the three-dot menu → Add File |
| **Scenario 3** | Click "Download All", verify the download completes, and validate the filename |
| **E2E** | Full end-to-end smoke test covering all three scenarios in sequence |

---

## Tech Stack

| Tool | Version | Purpose |
|---|---|---|
| [Playwright](https://playwright.dev) | `^1.44` | Browser automation & assertions |
| [TypeScript](https://www.typescriptlang.org) | `^5.4` | Type-safe test authoring |
| Node.js | `>=18` | Runtime |

---

## Installation

```bash
# 1. Clone the repository
git clone <repo-url>
cd fileio-playwright-automation

# 2. Install Node dependencies
npm install

# 3. Install Playwright browser binaries
npx playwright install
```

---

## Running Tests

### Default (headless, Chromium)
```bash
npx playwright test
```

### Headed mode (watch the browser)
```bash
HEADLESS=false npx playwright test
# or
npm run test:headed
```

### Debug mode (Playwright inspector)
```bash
npx playwright test --debug
# or
npm run test:debug
```

### Playwright UI mode (interactive)
```bash
npx playwright test --ui
# or
npm run test:ui
```

### Run a specific test file
```bash
npx playwright test tests/upload-download.spec.ts
```

### Run a specific scenario by title
```bash
npx playwright test -g "Scenario 1"
```

### CI mode (no retries shown interactively)
```bash
CI=true npx playwright test
```

---

## Viewing Reports

After a test run an HTML report is automatically generated:

```bash
npx playwright show-report
# or
npm run report
```

Open `playwright-report/index.html` in a browser to see:
- Test pass/fail status with durations
- Screenshots captured on failure
- Trace viewer for failed tests (on first retry)
- Video recordings (on first retry)

---

## Folder Structure

```
project-root/
│
├── tests/
│   └── upload-download.spec.ts     # All test scenarios
│
├── pages/
│   └── fileio.page.ts              # Page Object Model for File.io
│
├── utils/
│   ├── constants.ts                # Reusable constants (paths, timeouts, URLs)
│   └── fileUtils.ts                # Filesystem helpers (save, validate, clean)
│
├── test-data/
│   ├── sample.csv                  # Auto-generated CSV test data
│   ├── sample.png                  # Auto-generated PNG test data
│   └── sample.pdf                  # Auto-generated PDF test data
│
├── downloads/                      # Downloaded files land here (git-ignored)
├── screenshots/                    # Manual screenshots (git-ignored)
├── playwright-report/              # HTML test report (git-ignored)
├── test-results/                   # Raw Playwright artifacts (git-ignored)
│
├── playwright.config.ts            # Playwright configuration
├── package.json                    # Node dependencies and npm scripts
├── tsconfig.json                   # TypeScript compiler configuration
├── .gitignore
└── README.md
```

---

## Configuration Highlights (`playwright.config.ts`)

| Setting | Value | Notes |
|---|---|---|
| `screenshot` | `only-on-failure` | Screenshots captured automatically on test failure |
| `trace` | `on-first-retry` | Playwright trace file generated on first retry |
| `video` | `on-first-retry` | Video recorded on first retry |
| `retries` | `2` on CI / `1` locally | Automatic retry for flaky network conditions |
| `timeout` | `60 000 ms` | Per-test timeout (generous for upload/download) |
| `workers` | `1` | Serial execution to avoid file.io rate limits |
| `reporter` | HTML + List + JSON | Multiple reporters for CI and local use |

---

## Assumptions

1. **Internet access is required.** Tests run against the live `https://www.file.io` service.
2. **File.io does not require authentication** for basic upload/download operations.
3. **Download-All behaviour** — when multiple files are uploaded, File.io bundles them into a single `.zip` archive for download. The test validates the `.zip` extension accordingly.
4. **Three-dot menu** — the options menu is exposed on hover over an uploaded file row. Locators target the first uploaded file row.
5. **Test data is auto-generated** on first run if the files in `test-data/` are absent. Pre-placing your own files is supported.
6. **Rate limiting** — tests run serially (`workers: 1`) to avoid triggering File.io rate limits.

---

## Validation Coverage

| Validation | Method |
|---|---|
| Page loads successfully | `expect(title).toBeTruthy()` + URL assertion |
| Upload success indication | Success toast or non-empty file list |
| Uploaded filenames visible in list | `verifyFileInList()` per filename |
| Download event triggered | `page.waitForEvent('download')` |
| Downloaded file exists on disk | `fs.existsSync()` |
| Downloaded file is non-empty | `fs.statSync().size > 0` |
| Downloaded filename is a zip archive | `.endsWith('.zip')` assertion |

---

## Cleaning Artefacts

```bash
npm run clean
```

This removes the contents of `downloads/`, `screenshots/`, `playwright-report/`, and `test-results/`.

---

## Troubleshooting

| Issue | Resolution |
|---|---|
| Tests time out on upload | Increase `UPLOAD_TIMEOUT` in `utils/constants.ts` |
| `npx playwright install` required | Run `npx playwright install chromium` |
| Three-dot menu not found | File.io may have changed its UI; update locators in `pages/fileio.page.ts` |
| Download does not start | Verify `acceptDownloads: true` is set in `playwright.config.ts` |
