import JSZip from 'jszip';
import { DownloadItem, FIELD_LIMITS } from '../types';

export interface UploadedBlobPackage {
  blob: Blob;
  fileName: string;
  mimeType: string;
  byteSize: number;
  sizeLabel: string;
  previewText: string;
  fileCount?: number;
  isFolderArchive?: boolean;
}

export interface ServerUploadResult {
  fileId: string;
  fileName: string;
  mimeType: string;
  byteSize: number;
  checksum: string;
  downloadUrl: string;
}

export interface FolderFileEntry {
  relativePath: string;
  file: File;
}

export async function computeBufferSha256Hex(buffer: ArrayBuffer): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  const bytes = new Uint8Array(buffer);
  let hash = 2166136261;
  for (let i = 0; i < bytes.length; i++) {
    hash ^= bytes[i];
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

export async function computeSha256Hex(content: string): Promise<string> {
  const encoder = new TextEncoder();
  return computeBufferSha256Hex(encoder.encode(content).buffer as ArrayBuffer);
}

export function formatExactByteSize(bytes: number): string {
  if (bytes < 1024) {
    return `${Math.max(bytes, 1)} B`;
  }
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }
  if (bytes < 1024 * 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export function formatByteSizeLabel(content: string): string {
  const bytes = new Blob([content]).size;
  return formatExactByteSize(bytes);
}

export function sanitizeFileName(rawName: string): string {
  const cleaned = rawName
    .trim()
    .replace(/\s+/g, '-')
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, FIELD_LIMITS.item.fileName.maxLength);
  return cleaned || 'upload.bin';
}

export function sanitizeIdentifier(prefix: string, raw: string): string {
  const slug = raw
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${slug || 'entry'}_${rand}`;
}

function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

const TEXT_EXTENSIONS = new Set([
  'txt',
  'md',
  'json',
  'js',
  'mjs',
  'cjs',
  'ts',
  'tsx',
  'jsx',
  'css',
  'scss',
  'html',
  'htm',
  'svg',
  'xml',
  'py',
  'sh',
  'bash',
  'zsh',
  'yaml',
  'yml',
  'toml',
  'ini',
  'cfg',
  'conf',
  'csv',
  'lua',
  'gd',
  'cs',
  'c',
  'h',
  'cpp',
  'rs',
]);

function isLikelyTextFile(file: File): boolean {
  if (file.type.startsWith('text/')) return true;
  if (
    file.type === 'application/json' ||
    file.type === 'application/javascript' ||
    file.type === 'image/svg+xml'
  ) {
    return true;
  }
  const ext = file.name.split('.').pop()?.toLowerCase() || '';
  return TEXT_EXTENSIONS.has(ext);
}

export async function prepareSingleFileForUpload(
  file: File
): Promise<UploadedBlobPackage> {
  if (file.size <= 0) {
    throw new Error('The selected file is empty.');
  }

  const fileName = sanitizeFileName(file.name);
  const mimeType = (file.type || 'application/octet-stream').slice(0, 120);
  const sizeLabel = formatExactByteSize(file.size);

  let previewText = `Attached file: ${fileName}\nType: ${mimeType}\nSize: ${sizeLabel} (${file.size.toLocaleString()} bytes)`;

  if (isLikelyTextFile(file)) {
    const slice = file.slice(0, 65536);
    const decoded = await slice.text();
    if (decoded.trim().length > 0) {
      previewText =
        file.size > 4000
          ? `${decoded.slice(0, 3900)}\n\n... (preview truncated; full ${sizeLabel} file included on download)`
          : decoded;
    }
  }

  return {
    blob: file,
    fileName,
    mimeType,
    byteSize: file.size,
    sizeLabel,
    previewText,
    isFolderArchive: false,
  };
}

function shouldIgnorePath(relativePath: string): boolean {
  const parts = relativePath.split('/').map((p) => p.toLowerCase());
  const baseName = parts[parts.length - 1] || '';
  if (baseName === '.ds_store' || baseName === 'thumbs.db') return true;
  return parts.some(
    (part) =>
      part === 'node_modules' ||
      part === '.git' ||
      part === '__pycache__'
  );
}

export function collectDirectoryInputFiles(fileList: FileList): {
  folderName: string;
  entries: FolderFileEntry[];
} {
  const files = Array.from(fileList);
  const firstRel = files[0]?.webkitRelativePath || '';
  const rootFolder = firstRel.includes('/')
    ? firstRel.split('/')[0]
    : 'folder-bundle';

  const entries: FolderFileEntry[] = files.map((file) => ({
    relativePath: file.webkitRelativePath || `${rootFolder}/${file.name}`,
    file,
  }));

  return { folderName: rootFolder, entries };
}

interface WebKitFileSystemEntry {
  isFile: boolean;
  isDirectory: boolean;
  name: string;
  fullPath: string;
  file?: (
    successCallback: (file: File) => void,
    errorCallback?: (err: unknown) => void
  ) => void;
  createReader?: () => {
    readEntries: (
      successCallback: (entries: WebKitFileSystemEntry[]) => void,
      errorCallback?: (err: unknown) => void
    ) => void;
  };
}

function readAllDirectoryEntries(
  reader: NonNullable<WebKitFileSystemEntry['createReader']> extends () => infer R ? R : never
): Promise<WebKitFileSystemEntry[]> {
  return new Promise((resolve, reject) => {
    const all: WebKitFileSystemEntry[] = [];
    const readNext = () => {
      reader.readEntries(
        (batch) => {
          if (batch.length === 0) {
            resolve(all);
          } else {
            all.push(...batch);
            readNext();
          }
        },
        (err) => reject(err)
      );
    };
    readNext();
  });
}

async function traverseEntry(
  entry: WebKitFileSystemEntry,
  prefix: string,
  out: FolderFileEntry[]
): Promise<void> {
  const relPath = prefix ? `${prefix}/${entry.name}` : entry.name;
  if (shouldIgnorePath(relPath)) return;

  if (entry.isFile && entry.file) {
    const file = await new Promise<File>((resolve, reject) => {
      entry.file!(resolve, reject);
    });
    out.push({ relativePath: relPath, file });
  } else if (entry.isDirectory && entry.createReader) {
    const reader = entry.createReader();
    const children = await readAllDirectoryEntries(reader);
    for (const child of children) {
      await traverseEntry(child, relPath, out);
    }
  }
}

export async function collectDroppedEntries(dataTransfer: DataTransfer): Promise<{
  isFolderDrop: boolean;
  folderName: string;
  entries: FolderFileEntry[];
}> {
  const items = Array.from(dataTransfer.items || []);
  const entriesList = items
    .map((item) => {
      const withEntry = item as unknown as {
        webkitGetAsEntry?: () => WebKitFileSystemEntry | null;
      };
      return withEntry.webkitGetAsEntry ? withEntry.webkitGetAsEntry() : null;
    })
    .filter((entry): entry is WebKitFileSystemEntry => entry !== null);

  if (entriesList.length > 0) {
    const hasDirectory = entriesList.some((e) => e.isDirectory);
    if (hasDirectory || entriesList.length > 1) {
      const collected: FolderFileEntry[] = [];
      for (const entry of entriesList) {
        await traverseEntry(entry, '', collected);
      }
      const folderName =
        entriesList.length === 1 && entriesList[0].isDirectory
          ? entriesList[0].name
          : 'folder-bundle';
      return { isFolderDrop: true, folderName, entries: collected };
    }
  }

  const files = Array.from(dataTransfer.files || []);
  if (files.length > 1) {
    return {
      isFolderDrop: true,
      folderName: 'folder-bundle',
      entries: files.map((file) => ({
        relativePath: file.webkitRelativePath || file.name,
        file,
      })),
    };
  }

  return {
    isFolderDrop: false,
    folderName: files[0]?.name || 'upload',
    entries: files.map((file) => ({
      relativePath: file.name,
      file,
    })),
  };
}

export async function packageFolderAsZip(
  folderName: string,
  rawEntries: FolderFileEntry[],
  onProgress?: (percent: number) => void
): Promise<UploadedBlobPackage> {
  const entries = rawEntries.filter(
    (entry) => !shouldIgnorePath(entry.relativePath)
  );

  if (entries.length === 0) {
    throw new Error('The selected folder has no uploadable files.');
  }

  const totalRawBytes = entries.reduce((sum, e) => sum + e.file.size, 0);
  const zip = new JSZip();

  for (const entry of entries) {
    zip.file(entry.relativePath, entry.file);
  }

  const zipBlob = await zip.generateAsync(
    {
      type: 'blob',
      compression: 'DEFLATE',
      compressionOptions: { level: 5 },
      streamFiles: true,
    },
    (metadata) => {
      onProgress?.(Math.round(metadata.percent));
    }
  );

  const baseName = sanitizeFileName(folderName).replace(/\.zip$/i, '') || 'folder';
  const fileName = sanitizeFileName(`${baseName}.zip`);
  const sizeLabel = formatExactByteSize(zipBlob.size);

  const maxListed = 60;
  const listedFiles = entries
    .slice(0, maxListed)
    .map(
      (entry) =>
        `  - ${entry.relativePath} (${formatExactByteSize(entry.file.size)})`
    )
    .join('\n');
  const overflowNote =
    entries.length > maxListed
      ? `\n  ... and ${entries.length - maxListed} more files`
      : '';

  const previewText = [
    `Folder Archive: ${fileName}`,
    `Files Included: ${entries.length.toLocaleString()}`,
    `Uncompressed Size: ${formatExactByteSize(totalRawBytes)}`,
    `Compressed ZIP Size: ${sizeLabel}`,
    '',
    'Contents:',
    `${listedFiles}${overflowNote}`,
  ]
    .join('\n')
    .slice(0, FIELD_LIMITS.item.packageContent.maxLength);

  return {
    blob: zipBlob,
    fileName,
    mimeType: 'application/zip',
    byteSize: zipBlob.size,
    sizeLabel,
    previewText,
    fileCount: entries.length,
    isFolderArchive: true,
  };
}

const CHUNK_SIZE_BYTES = 4 * 1024 * 1024;

function uploadSingleRequest(
  pkg: UploadedBlobPackage,
  idToken: string,
  onProgress?: (percent: number) => void
): Promise<ServerUploadResult> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/uploads', true);
    xhr.setRequestHeader('Authorization', `Bearer ${idToken}`);
    xhr.setRequestHeader('X-File-Name', encodeURIComponent(pkg.fileName));
    xhr.setRequestHeader('X-Mime-Type', pkg.mimeType || 'application/octet-stream');
    xhr.setRequestHeader('Content-Type', 'application/octet-stream');

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        onProgress?.(Math.min(100, Math.round((event.loaded / event.total) * 100)));
      }
    };

    xhr.onload = () => {
      try {
        const body = JSON.parse(xhr.responseText || '{}') as ServerUploadResult & {
          error?: string;
        };
        if (xhr.status >= 200 && xhr.status < 300 && body.downloadUrl) {
          resolve(body);
        } else {
          reject(new Error(body.error || `Upload failed with status ${xhr.status}.`));
        }
      } catch {
        reject(new Error(`Upload failed with status ${xhr.status}.`));
      }
    };

    xhr.onerror = () => {
      reject(new Error('Network error during file upload.'));
    };

    xhr.send(pkg.blob);
  });
}

function sendChunkXhr(
  fileId: string,
  chunk: Blob,
  idToken: string,
  onChunkProgress: (loadedBytes: number) => void
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', `/api/uploads/${encodeURIComponent(fileId)}/chunk`, true);
    xhr.setRequestHeader('Authorization', `Bearer ${idToken}`);
    xhr.setRequestHeader('Content-Type', 'application/octet-stream');

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        onChunkProgress(event.loaded);
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve();
      } else {
        try {
          const body = JSON.parse(xhr.responseText || '{}') as { error?: string };
          reject(new Error(body.error || `Chunk upload failed (${xhr.status}).`));
        } catch {
          reject(new Error(`Chunk upload failed (${xhr.status}).`));
        }
      }
    };

    xhr.onerror = () => {
      reject(new Error('Network error while uploading file chunk.'));
    };

    xhr.send(chunk);
  });
}

export async function uploadPackageToServer(
  pkg: UploadedBlobPackage,
  idToken: string,
  onProgress?: (percent: number) => void
): Promise<ServerUploadResult> {
  if (pkg.blob.size <= CHUNK_SIZE_BYTES) {
    return uploadSingleRequest(pkg, idToken, onProgress);
  }

  const initResp = await fetch('/api/uploads/init', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${idToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      fileName: pkg.fileName,
      mimeType: pkg.mimeType || 'application/octet-stream',
    }),
  });
  const initData = (await initResp.json().catch(() => ({}))) as {
    fileId?: string;
    error?: string;
  };
  if (!initResp.ok || !initData.fileId) {
    throw new Error(initData.error || `Upload initialization failed (${initResp.status}).`);
  }

  const totalBytes = pkg.blob.size;
  let offset = 0;

  while (offset < totalBytes) {
    const end = Math.min(offset + CHUNK_SIZE_BYTES, totalBytes);
    const chunk = pkg.blob.slice(offset, end);
    const baseOffset = offset;
    await sendChunkXhr(initData.fileId, chunk, idToken, (loaded) => {
      const overall = Math.min(totalBytes, baseOffset + loaded);
      onProgress?.(Math.min(99, Math.round((overall / totalBytes) * 100)));
    });
    offset = end;
    onProgress?.(Math.min(99, Math.round((offset / totalBytes) * 100)));
  }

  const completeResp = await fetch(
    `/api/uploads/${encodeURIComponent(initData.fileId)}/complete`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${idToken}`,
      },
    }
  );
  const completeData = (await completeResp.json().catch(() => ({}))) as ServerUploadResult & {
    error?: string;
  };
  if (!completeResp.ok || !completeData.downloadUrl) {
    throw new Error(completeData.error || `Failed to finalize upload (${completeResp.status}).`);
  }
  onProgress?.(100);
  return completeData;
}

export async function deleteUploadedServerFile(
  externalUrl: string,
  idToken: string
): Promise<void> {
  const match = externalUrl.match(/^\/api\/uploads\/([a-zA-Z0-9_-]+)\//);
  if (!match) return;
  const fileId = match[1];
  try {
    await fetch(`/api/uploads/${encodeURIComponent(fileId)}`, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${idToken}`,
      },
    });
  } catch {
    // Ignore cleanup errors if file already removed
  }
}

export interface StoredFileRecord {
  fileName: string;
  mimeType: string;
  encoding: 'utf-8' | 'base64';
  content: string;
}

export function triggerFileRecordDownload(record: StoredFileRecord): void {
  let blob: Blob;
  if (record.encoding === 'base64') {
    const bytes = base64ToUint8Array(record.content);
    blob = new Blob([bytes.buffer as ArrayBuffer], {
      type: record.mimeType || 'application/octet-stream',
    });
  } else {
    blob = new Blob([record.content], {
      type: record.mimeType || 'text/plain;charset=utf-8',
    });
  }

  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = record.fileName || 'download.bin';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
}

export function triggerRealDownload(
  item: DownloadItem,
  uploadedRecord?: StoredFileRecord | null
): void {
  if (item.externalUrl && item.externalUrl.startsWith('/api/uploads/')) {
    const link = document.createElement('a');
    link.href = item.externalUrl;
    link.download = item.fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    return;
  }

  if (uploadedRecord) {
    triggerFileRecordDownload(uploadedRecord);
    return;
  }

  if (item.externalUrl && item.externalUrl.startsWith('https://')) {
    const link = document.createElement('a');
    link.href = item.externalUrl;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.download = item.fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    return;
  }

  const blob = new Blob([item.packageContent], { type: 'text/plain;charset=utf-8' });
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = item.fileName || `${item.id}.txt`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
}

export function formatRelativeDate(value: Date | { toDate: () => Date } | undefined): string {
  if (!value) return 'Just now';
  const date = value instanceof Date ? value : value.toDate();
  const diffMs = Date.now() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 30) return `${diffDays}d ago`;
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}
