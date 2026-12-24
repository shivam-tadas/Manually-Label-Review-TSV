# Manually Label Review TSV

A lightweight, zero-dependency browser GUI for manually labeling Android app reviews stored in local `.tsv` (tab-separated values) files.

> **Personal Use Only:** This is a side project meant for manually labelling app reviews for the project [Android-App-Review-Sentiment-Analysis](https://github.com/shivam-tadas/Android-App-Review-Sentiment-Analysis) and is intended **only for personal use** on your own local machine. It does not include authentication, multi-user concurrency control, server-side persistence, or production security hardening. The source code has been completely written with AI tools and has not been thoroughly tested and verified.

---

## Features

- **Floating White Workspace:** Clean single-review card interface floating over a soft light-green backdrop.
- **One-by-One Review Flow:** Displays `app_name`, `package_name`, `app_version`, star `rating`, `user_name`, `thumbs_up`, `timestamp`, `review_id`, and `review_text` clearly.
- **Sentiment Labeling:** Assign `positive`, `neutral`, or `negative` (or clear an existing label) with buttons or keyboard shortcuts.
- **Manual Save Control:** Edits stay in memory until you click **Save** (or press `Ctrl+S` / `Cmd+S`), with an **Unsaved changes** indicator and a warning before discarding unsaved work.
  - **Direct Disk Save (Chrome / Edge):** Uses the browser's File System Access API (`window.showOpenFilePicker`) to write changes directly back to the opened local `.tsv` file.
  - **Download Fallback (Firefox / Safari / other):** Falls back to standard file selection and downloads an updated `.tsv` file when you click **Save**.
- **Progress & Filtering:** Live progress bar, per-label counts (`Pos`, `Neu`, `Neg`, `Left`), **Show unlabeled only** filter, **Auto-advance after labeling** toggle, and quick jump by review number.
- **Zero External Dependencies:** Pure HTML, CSS, and ES modules served by a minimal built-in Node.js HTTP server.

---

## Expected TSV Format

The app expects a tab-separated file with a header row similar to:

```text
app_name	package_name	review_id	user_name	rating	thumbs_up	app_version	timestamp	review_text	manual_label
```

- `manual_label` (or the last column if `manual_label` is not named) is updated with `positive`, `negative`, `neutral`, or left blank when cleared.
- Rows with an empty or omitted trailing `manual_label` column are supported.
- A sample dataset is included in [sample_reviews.tsv](sample_reviews.tsv).

---

## Requirements

- **Node.js** (v18+ recommended; tested on Node.js v25)
- A modern browser (**Chrome** or **Edge** recommended for direct local file saving via the File System Access API)

---

## Getting Started

1. Start the local server from the project directory:

   ```powershell
   npm start
   ```

   By default, the server listens on `http://localhost:3000`. You can override the port with the `PORT` environment variable:

   ```powershell
   $env:PORT = '3123'; npm start
   ```

2. Open `http://localhost:3000` in your browser.
3. Click **Open TSV File** (or drag and drop a `.tsv` file onto the drop zone) and select your local `.tsv` file (for example, `sample_reviews.tsv`).
4. Label each review and click **Save** (or press `Ctrl+S` / `Cmd+S`) to write your changes back to the file.

---

## Keyboard Shortcuts

| Key | Action |
| --- | --- |
| `1` | Label as **Positive** |
| `2` | Label as **Neutral** |
| `3` | Label as **Negative** |
| `0` or `Backspace` | **Clear** current label |
| `←` / `→` | Previous / Next review |
| `U` | Jump to **Next Unlabeled** review |
| `Ctrl+S` / `Cmd+S` | **Save** changes |

---

## Project Structure

```text
.
├── index.html          # Main HTML structure (open-file screen & labeling workspace)
├── styles.css          # Light green backdrop, floating white window, and card styles
├── server.mjs          # Minimal Node.js static file server (http://localhost:3000)
├── package.json        # Scripts for starting the server and running tests
├── sample_reviews.tsv  # Sample Spotify app reviews TSV for testing
├── src/
│   ├── app.js          # UI state, labeling logic, keyboard shortcuts, and manual save
│   ├── fileSync.js     # File System Access API & download fallback helpers
│   └── tsv.js          # TSV parser, serializer, and progress stats calculator
└── tests/
    └── tsv.test.js     # Unit tests using Node's built-in test runner
```

---

## Running Tests

Run the unit tests for the TSV parser, serializer, and statistics helper:

```powershell
npm test
```
