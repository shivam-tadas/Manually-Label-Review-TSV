/**
 * TSV parsing and serialization utilities for manual review labeling.
 * Preserves original columns, line endings, and row ordering.
 */

export const VALID_LABELS = ['positive', 'negative', 'neutral'];

/**
 * Detect the dominant line ending in a TSV string.
 * @param {string} text
 * @returns {'\r\n' | '\n'}
 */
export function detectLineEnding(text) {
  return text.includes('\r\n') ? '\r\n' : '\n';
}

/**
 * Parse a TSV string into headers, rows, and metadata.
 * Handles rows where the trailing manual_label column may be omitted or empty.
 * @param {string} rawText
 * @returns {{ headers: string[], rows: Record<string, string>[], lineEnding: '\r\n' | '\n', labelColumn: string, trailingNewline: boolean }}
 */
export function parseTSV(rawText) {
  const lineEnding = detectLineEnding(rawText);
  const trailingNewline = rawText.endsWith('\n');
  const lines = rawText.split(/\r?\n/);

  // Remove trailing empty line caused by a final newline
  if (lines.length > 0 && lines[lines.length - 1] === '') {
    lines.pop();
  }

  if (lines.length === 0) {
    throw new Error('The selected TSV file is empty.');
  }

  const headers = lines[0].split('\t').map((h) => h.trim());
  if (headers.length === 0 || (headers.length === 1 && headers[0] === '')) {
    throw new Error('The TSV header row is empty.');
  }

  // Use 'manual_label' if present, otherwise use the last column
  const labelColumn = headers.includes('manual_label')
    ? 'manual_label'
    : headers[headers.length - 1];

  const rows = [];
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];
    if (line === '') continue; // skip blank lines inside file

    const cells = line.split('\t');
    const row = {};
    for (let colIdx = 0; colIdx < headers.length; colIdx++) {
      row[headers[colIdx]] = cells[colIdx] !== undefined ? cells[colIdx] : '';
    }
    rows.push(row);
  }

  return {
    headers,
    rows,
    lineEnding,
    labelColumn,
    trailingNewline,
  };
}

/**
 * Serialize parsed TSV data back into a TSV string.
 * @param {{ headers: string[], rows: Record<string, string>[], lineEnding: '\r\n' | '\n', trailingNewline: boolean }} data
 * @returns {string}
 */
export function serializeTSV(data) {
  const { headers, rows, lineEnding = '\n', trailingNewline = true } = data;
  const headerLine = headers.join('\t');
  const rowLines = rows.map((row) =>
    headers.map((header) => sanitizeCell(row[header] ?? '')).join('\t')
  );
  const content = [headerLine, ...rowLines].join(lineEnding);
  return trailingNewline ? content + lineEnding : content;
}

/**
 * Ensure a cell value does not contain raw tabs or newlines that would corrupt TSV structure.
 * @param {string} value
 * @returns {string}
 */
function sanitizeCell(value) {
  return String(value).replace(/[\t\r\n]+/g, ' ');
}

/**
 * Compute labeling progress statistics.
 * @param {Record<string, string>[]} rows
 * @param {string} labelColumn
 */
export function computeStats(rows, labelColumn) {
  let positive = 0;
  let negative = 0;
  let neutral = 0;
  let unlabeled = 0;

  for (const row of rows) {
    const val = (row[labelColumn] ?? '').trim().toLowerCase();
    if (val === 'positive') positive++;
    else if (val === 'negative') negative++;
    else if (val === 'neutral') neutral++;
    else unlabeled++;
  }

  const total = rows.length;
  const labeled = total - unlabeled;
  const percent = total > 0 ? Math.round((labeled / total) * 100) : 0;

  return { total, labeled, unlabeled, positive, negative, neutral, percent };
}
