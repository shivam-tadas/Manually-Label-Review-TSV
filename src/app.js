import { parseTSV, serializeTSV, computeStats } from './tsv.js';
import {
  pickLocalTSVFile,
  openFromDrop,
  writeTSVToHandle,
  downloadTSV,
} from './fileSync.js';

const state = {
  fileName: '',
  fileHandle: null,
  syncMode: 'live', // 'live' | 'download'
  parsed: null, // { headers, rows, lineEnding, labelColumn, trailingNewline }
  currentIndex: 0, // index in parsed.rows
  unlabeledOnly: false,
  autoAdvance: true,
  isSaving: false,
  hasUnsavedChanges: false,
  lastSavedAt: null,
};

// DOM Elements
const openScreen = document.getElementById('open-screen');
const workspaceScreen = document.getElementById('workspace-screen');
const dropZone = document.getElementById('drop-zone');
const btnOpenFile = document.getElementById('btn-open-file');
const openError = document.getElementById('open-error');

const fileNameEl = document.getElementById('file-name');
const syncStatusEl = document.getElementById('sync-status');
const syncTextEl = document.getElementById('sync-text');
const btnSave = document.getElementById('btn-save');
const btnSwitchFile = document.getElementById('btn-switch-file');

const progressSummary = document.getElementById('progress-summary');
const progressPercent = document.getElementById('progress-percent');
const progressFill = document.getElementById('progress-fill');
const progressTrack = document.querySelector('.progress-track');
const countPos = document.getElementById('count-pos');
const countNeu = document.getElementById('count-neu');
const countNeg = document.getElementById('count-neg');
const countRem = document.getElementById('count-rem');

const chkUnlabeledOnly = document.getElementById('chk-unlabeled-only');
const chkAutoAdvance = document.getElementById('chk-auto-advance');
const doneBanner = document.getElementById('done-banner');
const emptyFilterBanner = document.getElementById('empty-filter-banner');
const reviewCard = document.getElementById('review-card');

const metaAppName = document.getElementById('meta-app-name');
const metaPackage = document.getElementById('meta-package');
const metaVersion = document.getElementById('meta-version');
const metaRating = document.getElementById('meta-rating');
const metaUser = document.getElementById('meta-user');
const metaThumbs = document.getElementById('meta-thumbs');
const metaTime = document.getElementById('meta-time');
const metaReviewId = document.getElementById('meta-review-id');
const reviewTextEl = document.getElementById('review-text');
const currentLabelBadge = document.getElementById('current-label-badge');

const btnPositive = document.getElementById('btn-positive');
const btnNeutral = document.getElementById('btn-neutral');
const btnNegative = document.getElementById('btn-negative');
const btnClear = document.getElementById('btn-clear');

const btnPrev = document.getElementById('btn-prev');
const btnNext = document.getElementById('btn-next');
const btnNextUnlabeled = document.getElementById('btn-next-unlabeled');
const inputJump = document.getElementById('input-jump');
const navTotal = document.getElementById('nav-total');

// --- File Opening ---

async function handleOpenFile() {
  if (
    state.hasUnsavedChanges &&
    !window.confirm('You have unsaved changes. Open another file and discard them?')
  ) {
    return;
  }
  clearOpenError();
  try {
    const result = await pickLocalTSVFile();
    loadOpenedFile(result);
  } catch (err) {
    if (err?.name === 'AbortError') return;
    showOpenError(err?.message || 'Unable to open the selected file.');
  }
}

function loadOpenedFile({ name, text, handle, mode }) {
  try {
    const parsed = parseTSV(text);
    if (parsed.rows.length === 0) {
      showOpenError('The TSV file has headers but no review rows.');
      return;
    }

    state.fileName = name;
    state.fileHandle = handle;
    state.syncMode = mode;
    state.parsed = parsed;
    state.hasUnsavedChanges = false;
    state.lastSavedAt = null;

    // Start at the first unlabeled row if one exists, otherwise row 0
    const firstUnlabeled = parsed.rows.findIndex(
      (r) => !(r[parsed.labelColumn] ?? '').trim()
    );
    state.currentIndex = firstUnlabeled >= 0 ? firstUnlabeled : 0;

    openScreen.classList.add('hidden');
    workspaceScreen.classList.remove('hidden');
    render();
  } catch (err) {
    showOpenError(err?.message || 'Failed to parse the TSV file.');
  }
}

function showOpenError(msg) {
  openError.textContent = msg;
  openError.classList.remove('hidden');
}

function clearOpenError() {
  openError.textContent = '';
  openError.classList.add('hidden');
}

// --- Manual TSV Persistence ---

async function handleSave() {
  if (!state.parsed || state.isSaving) return;
  const content = serializeTSV(state.parsed);

  if (state.syncMode === 'live' && state.fileHandle) {
    state.isSaving = true;
    btnSave.disabled = true;
    updateSyncStatus('Saving...', 'sync-live');
    try {
      await writeTSVToHandle(state.fileHandle, content);
      state.hasUnsavedChanges = false;
      state.lastSavedAt = new Date();
    } catch (err) {
      state.syncMode = 'download';
      updateSyncStatus('Direct write failed — click Save to download TSV', 'sync-error');
      console.error('Failed to write TSV:', err);
      state.isSaving = false;
      btnSave.disabled = !state.hasUnsavedChanges;
      return;
    } finally {
      state.isSaving = false;
    }
  } else {
    downloadTSV(state.fileName, content);
    state.hasUnsavedChanges = false;
    state.lastSavedAt = new Date();
  }

  render();
}

function updateSyncStatus(text, className) {
  syncTextEl.textContent = text;
  syncStatusEl.className = `sync-pill ${className}`;
}

// --- Labeling & Navigation ---

function getVisibleIndices() {
  if (!state.parsed) return [];
  const { rows, labelColumn } = state.parsed;
  if (!state.unlabeledOnly) {
    return rows.map((_, idx) => idx);
  }
  return rows
    .map((row, idx) => ((row[labelColumn] ?? '').trim() === '' ? idx : -1))
    .filter((idx) => idx !== -1);
}

function applyLabel(label) {
  if (!state.parsed) return;
  const { rows, labelColumn } = state.parsed;
  const row = rows[state.currentIndex];
  if (!row) return;

  row[labelColumn] = label;
  state.hasUnsavedChanges = true;

  if (state.autoAdvance) {
    advanceAfterLabel();
  }
  render();
}

function advanceAfterLabel() {
  const visible = getVisibleIndices();
  if (visible.length === 0) return;

  if (state.unlabeledOnly) {
    // Current row just became labeled, so pick the next unlabeled index >= currentIndex, or wrap to first
    const next = visible.find((idx) => idx > state.currentIndex) ?? visible[0];
    if (next !== undefined) state.currentIndex = next;
  } else {
    if (state.currentIndex < state.parsed.rows.length - 1) {
      state.currentIndex += 1;
    }
  }
}

function moveRelative(delta) {
  const visible = getVisibleIndices();
  if (visible.length === 0) return;

  const pos = visible.indexOf(state.currentIndex);
  if (pos === -1) {
    state.currentIndex = visible[0];
  } else {
    const nextPos = Math.max(0, Math.min(visible.length - 1, pos + delta));
    state.currentIndex = visible[nextPos];
  }
  render();
}

function jumpToNextUnlabeled() {
  if (!state.parsed) return;
  const { rows, labelColumn } = state.parsed;
  const total = rows.length;
  for (let offset = 1; offset <= total; offset++) {
    const idx = (state.currentIndex + offset) % total;
    if (!(rows[idx][labelColumn] ?? '').trim()) {
      state.currentIndex = idx;
      render();
      return;
    }
  }
}

// --- Rendering ---

function render() {
  if (!state.parsed) return;
  const { rows, labelColumn } = state.parsed;
  const stats = computeStats(rows, labelColumn);

  fileNameEl.textContent = state.fileName;
  btnSave.disabled = !state.hasUnsavedChanges || state.isSaving;
  btnSave.textContent = state.syncMode === 'live' ? 'Save' : 'Save (Download TSV)';

  if (state.hasUnsavedChanges) {
    updateSyncStatus('Unsaved changes', 'sync-download');
  } else if (state.lastSavedAt) {
    const timeStr = state.lastSavedAt.toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    updateSyncStatus(`Saved (${timeStr})`, 'sync-live');
  } else {
    updateSyncStatus('No unsaved changes', 'sync-live');
  }

  // Progress bar & counts
  progressSummary.textContent = `${stats.labeled} / ${stats.total} labeled`;
  progressPercent.textContent = `(${stats.percent}%)`;
  progressFill.style.width = `${stats.percent}%`;
  progressTrack.setAttribute('aria-valuenow', String(stats.percent));
  countPos.textContent = String(stats.positive);
  countNeu.textContent = String(stats.neutral);
  countNeg.textContent = String(stats.negative);
  countRem.textContent = String(stats.unlabeled);

  doneBanner.classList.toggle('hidden', stats.unlabeled > 0);

  const visible = getVisibleIndices();
  if (visible.length === 0) {
    emptyFilterBanner.classList.remove('hidden');
    reviewCard.classList.add('hidden');
    setLabelButtonsDisabled(true);
    btnPrev.disabled = true;
    btnNext.disabled = true;
    btnNextUnlabeled.disabled = true;
    navTotal.textContent = 'of 0';
    inputJump.value = '0';
    return;
  }

  emptyFilterBanner.classList.add('hidden');
  reviewCard.classList.remove('hidden');
  setLabelButtonsDisabled(false);

  if (!visible.includes(state.currentIndex)) {
    state.currentIndex = visible[0];
  }

  const row = rows[state.currentIndex];
  const visiblePos = visible.indexOf(state.currentIndex);

  // Populate review metadata
  metaAppName.textContent = row.app_name || 'Unknown App';
  metaPackage.textContent = row.package_name || '—';
  metaPackage.classList.toggle('hidden', !row.package_name);
  metaVersion.textContent = row.app_version ? `v${row.app_version}` : 'v—';
  metaRating.textContent = formatStars(row.rating);
  metaUser.textContent = row.user_name || 'Anonymous';
  metaThumbs.textContent = `👍 ${formatNumber(row.thumbs_up)}`;
  metaTime.textContent = formatTimestamp(row.timestamp);
  metaReviewId.textContent = row.review_id || '—';
  reviewTextEl.textContent = row.review_text || '(No review text)';

  // Current label badge & active button highlight
  const currentLabel = (row[labelColumn] ?? '').trim().toLowerCase();
  updateLabelBadge(currentLabel);

  btnPositive.classList.toggle('is-active', currentLabel === 'positive');
  btnNeutral.classList.toggle('is-active', currentLabel === 'neutral');
  btnNegative.classList.toggle('is-active', currentLabel === 'negative');
  btnClear.disabled = currentLabel === '';

  // Navigation controls
  inputJump.max = String(visible.length);
  inputJump.value = String(visiblePos + 1);
  navTotal.textContent = `of ${visible.length}`;
  btnPrev.disabled = visiblePos <= 0;
  btnNext.disabled = visiblePos >= visible.length - 1;
  btnNextUnlabeled.disabled = stats.unlabeled === 0;
}

function setLabelButtonsDisabled(disabled) {
  btnPositive.disabled = disabled;
  btnNeutral.disabled = disabled;
  btnNegative.disabled = disabled;
  btnClear.disabled = disabled;
}

function updateLabelBadge(label) {
  currentLabelBadge.className = 'label-badge';
  if (label === 'positive') {
    currentLabelBadge.textContent = 'Positive';
    currentLabelBadge.classList.add('label-positive');
  } else if (label === 'neutral') {
    currentLabelBadge.textContent = 'Neutral';
    currentLabelBadge.classList.add('label-neutral');
  } else if (label === 'negative') {
    currentLabelBadge.textContent = 'Negative';
    currentLabelBadge.classList.add('label-negative');
  } else {
    currentLabelBadge.textContent = 'Unlabeled';
    currentLabelBadge.classList.add('label-unlabeled');
  }
}

function formatStars(ratingStr) {
  const num = Number(ratingStr);
  if (!Number.isFinite(num) || num <= 0) return 'No rating';
  const clamped = Math.max(0, Math.min(5, Math.round(num)));
  return `${'★'.repeat(clamped)}${'☆'.repeat(5 - clamped)} ${num}/5`;
}

function formatNumber(val) {
  const num = Number(val);
  return Number.isFinite(num) ? num.toLocaleString() : '0';
}

function formatTimestamp(ts) {
  if (!ts) return '—';
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return ts;
  return d.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

// --- Event Listeners ---

btnOpenFile.addEventListener('click', (e) => {
  e.stopPropagation();
  handleOpenFile();
});

dropZone.addEventListener('click', handleOpenFile);
dropZone.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    handleOpenFile();
  }
});

dropZone.addEventListener('dragover', (e) => {
  e.preventDefault();
  dropZone.classList.add('drag-over');
});

dropZone.addEventListener('dragleave', () => {
  dropZone.classList.remove('drag-over');
});

dropZone.addEventListener('drop', async (e) => {
  e.preventDefault();
  dropZone.classList.remove('drag-over');
  clearOpenError();
  try {
    const result = await openFromDrop(e.dataTransfer);
    if (result) loadOpenedFile(result);
  } catch (err) {
    showOpenError(err?.message || 'Unable to read dropped file.');
  }
});

btnSwitchFile.addEventListener('click', handleOpenFile);
btnSave.addEventListener('click', handleSave);

window.addEventListener('beforeunload', (e) => {
  if (state.hasUnsavedChanges) {
    e.preventDefault();
    e.returnValue = '';
  }
});

btnPositive.addEventListener('click', () => applyLabel('positive'));
btnNeutral.addEventListener('click', () => applyLabel('neutral'));
btnNegative.addEventListener('click', () => applyLabel('negative'));
btnClear.addEventListener('click', () => applyLabel(''));

btnPrev.addEventListener('click', () => moveRelative(-1));
btnNext.addEventListener('click', () => moveRelative(1));
btnNextUnlabeled.addEventListener('click', jumpToNextUnlabeled);

chkUnlabeledOnly.addEventListener('change', (e) => {
  state.unlabeledOnly = e.target.checked;
  render();
});

chkAutoAdvance.addEventListener('change', (e) => {
  state.autoAdvance = e.target.checked;
});

inputJump.addEventListener('change', () => {
  const visible = getVisibleIndices();
  const target = Number(inputJump.value);
  if (!Number.isFinite(target) || visible.length === 0) return;
  const clamped = Math.max(1, Math.min(visible.length, Math.round(target)));
  state.currentIndex = visible[clamped - 1];
  render();
});

// Keyboard shortcuts
document.addEventListener('keydown', (e) => {
  if (workspaceScreen.classList.contains('hidden')) return;

  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
    e.preventDefault();
    if (state.hasUnsavedChanges) handleSave();
    return;
  }

  const tag = document.activeElement?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA') return;

  if (e.key === '1') {
    e.preventDefault();
    applyLabel('positive');
  } else if (e.key === '2') {
    e.preventDefault();
    applyLabel('neutral');
  } else if (e.key === '3') {
    e.preventDefault();
    applyLabel('negative');
  } else if (e.key === '0' || e.key === 'Backspace') {
    e.preventDefault();
    applyLabel('');
  } else if (e.key === 'ArrowLeft') {
    e.preventDefault();
    moveRelative(-1);
  } else if (e.key === 'ArrowRight') {
    e.preventDefault();
    moveRelative(1);
  } else if (e.key === 'u' || e.key === 'U') {
    e.preventDefault();
    jumpToNextUnlabeled();
  }
});
