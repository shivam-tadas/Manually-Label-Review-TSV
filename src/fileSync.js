/**
 * Handles opening local TSV files and writing updates back in real time
 * using the File System Access API when available, with a fallback to
 * standard file input + download.
 */

export function supportsFileSystemAccess() {
  return typeof window !== 'undefined' && typeof window.showOpenFilePicker === 'function';
}

/**
 * Prompt the user to pick a local TSV file.
 * Returns { name, text, handle, mode: 'live' | 'download' }.
 */
export async function pickLocalTSVFile() {
  if (supportsFileSystemAccess()) {
    const [handle] = await window.showOpenFilePicker({
      multiple: false,
      types: [
        {
          description: 'TSV / Tab-Separated Values',
          accept: {
            'text/tab-separated-values': ['.tsv'],
            'text/plain': ['.tsv', '.txt'],
          },
        },
      ],
    });

    const permission = await ensureReadWritePermission(handle);
    const file = await handle.getFile();
    const text = await file.text();

    return {
      name: file.name,
      text,
      handle: permission ? handle : null,
      mode: permission ? 'live' : 'download',
    };
  }

  return pickViaInputFallback();
}

/**
 * Read a FileSystemFileHandle or File from a drag-and-drop event.
 * @param {DataTransfer} dataTransfer
 */
export async function openFromDrop(dataTransfer) {
  const items = Array.from(dataTransfer.items || []);
  const firstItem = items[0];

  if (firstItem && typeof firstItem.getAsFileSystemHandle === 'function') {
    try {
      const handle = await firstItem.getAsFileSystemHandle();
      if (handle && handle.kind === 'file') {
        const permission = await ensureReadWritePermission(handle);
        const file = await handle.getFile();
        const text = await file.text();
        return {
          name: file.name,
          text,
          handle: permission ? handle : null,
          mode: permission ? 'live' : 'download',
        };
      }
    } catch {
      // Fall through to standard file read
    }
  }

  const file = dataTransfer.files?.[0];
  if (!file) return null;
  const text = await file.text();
  return {
    name: file.name,
    text,
    handle: null,
    mode: 'download',
  };
}

/**
 * Request readwrite permission on a FileSystemFileHandle.
 * @param {FileSystemFileHandle} handle
 */
async function ensureReadWritePermission(handle) {
  try {
    if ((await handle.queryPermission({ mode: 'readwrite' })) === 'granted') {
      return true;
    }
    return (await handle.requestPermission({ mode: 'readwrite' })) === 'granted';
  } catch {
    return false;
  }
}

/**
 * Write updated TSV content directly to the opened local file.
 * @param {FileSystemFileHandle} handle
 * @param {string} content
 */
export async function writeTSVToHandle(handle, content) {
  const writable = await handle.createWritable();
  await writable.write(content);
  await writable.close();
}

/**
 * Trigger a browser download of the updated TSV content (fallback mode).
 * @param {string} filename
 * @param {string} content
 */
export function downloadTSV(filename, content) {
  const blob = new Blob([content], { type: 'text/tab-separated-values;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename || 'labeled_reviews.tsv';
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function pickViaInputFallback() {
  return new Promise((resolve, reject) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.tsv,.txt,text/tab-separated-values';
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) {
        reject(new DOMException('No file selected', 'AbortError'));
        return;
      }
      const text = await file.text();
      resolve({
        name: file.name,
        text,
        handle: null,
        mode: 'download',
      });
    };
    input.click();
  });
}
