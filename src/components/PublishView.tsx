import { FileUp, FolderUp, X } from 'lucide-react';
import { ChangeEvent, DragEvent, FormEvent, useEffect, useRef, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import {
  collectDirectoryInputFiles,
  collectDroppedEntries,
  packageFolderAsZip,
  prepareSingleFileForUpload,
  UploadedBlobPackage,
} from '../lib/downloadHelper';
import {
  createDownloadItem,
  createForumThread,
} from '../lib/firestoreService';
import {
  ACCENT_COLORS,
  AccentColor,
  DownloadItem,
  FIELD_LIMITS,
  FORUM_CATEGORIES,
  ForumCategory,
  ForumThread,
  ITEM_CATEGORIES,
  ItemCategory,
  LICENSE_TYPES,
  LicenseType,
} from '../types';

interface PublishViewProps {
  existingItems: DownloadItem[];
  defaultMode?: 'item' | 'thread';
  onItemCreated: (item: DownloadItem) => void;
  onThreadCreated: (thread: ForumThread) => void;
}

function formatPublishError(err: unknown, fallback: string): string {
  if (!(err instanceof Error)) return fallback;
  const raw = err.message.trim();
  if (raw.startsWith('{') && raw.endsWith('}')) {
    try {
      const parsed = JSON.parse(raw) as { error?: string; path?: string };
      if (parsed.error) {
        if (parsed.error.toLowerCase().includes('permission')) {
          return 'Publishing was rejected by database permissions. Make sure you are signed in with a verified Google account and all fields are valid.';
        }
        return parsed.error;
      }
    } catch {
      // Fall back to raw message
    }
  }
  return raw || fallback;
}

function buildAutoTitle(rawName: string): string {
  const stem = rawName.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
  if (stem.length >= FIELD_LIMITS.item.title.minLength) {
    return stem.slice(0, FIELD_LIMITS.item.title.maxLength);
  }
  if (rawName.trim().length >= FIELD_LIMITS.item.title.minLength) {
    return rawName.trim().slice(0, FIELD_LIMITS.item.title.maxLength);
  }
  return 'Uploaded Package';
}

export function PublishView({
  existingItems,
  defaultMode = 'item',
  onItemCreated,
  onThreadCreated,
}: PublishViewProps) {
  const { user, profile, signInWithGoogle } = useAuth();
  const [mode, setMode] = useState<'item' | 'thread'>(defaultMode);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const folderInputRef = useRef<HTMLInputElement | null>(null);

  // Item form state
  const [itemTitle, setItemTitle] = useState('');
  const [itemSummary, setItemSummary] = useState('');
  const [itemDescription, setItemDescription] = useState('');
  const [itemCategory, setItemCategory] = useState<ItemCategory>('Games');
  const [itemVersion, setItemVersion] = useState('1.0.0');
  const [itemFileName, setItemFileName] = useState('');
  const [itemLicense, setItemLicense] = useState<LicenseType>('MIT');
  const [itemContent, setItemContent] = useState('');
  const [itemExternalUrl, setItemExternalUrl] = useState('');
  const [itemAccent, setItemAccent] = useState<AccentColor>('teal');

  // Track auto-populated field values so replacing a file updates defaults without overwriting user edits
  const autoFilledRef = useRef<{
    title?: string;
    summary?: string;
    description?: string;
  }>({});

  // File / folder upload state
  const [uploadedPackage, setUploadedPackage] =
    useState<UploadedBlobPackage | null>(null);
  const [draggingFile, setDraggingFile] = useState(false);
  const [readingFile, setReadingFile] = useState(false);
  const [uploadStatusText, setUploadStatusText] = useState('');
  const [uploadPercent, setUploadPercent] = useState<number | null>(null);

  // Thread form state
  const [threadTitle, setThreadTitle] = useState('');
  const [threadCategory, setThreadCategory] = useState<ForumCategory>('Show & Tell');
  const [threadBody, setThreadBody] = useState('');
  const [linkedItemId, setLinkedItemId] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setMode(defaultMode);
    setError(null);
  }, [defaultMode]);

  useEffect(() => {
    if (folderInputRef.current) {
      folderInputRef.current.setAttribute('webkitdirectory', '');
      folderInputRef.current.setAttribute('directory', '');
    }
  }, [mode, user]);

  if (!user) {
    return (
      <section className="max-w-[760px] mx-auto px-4 sm:px-6 py-16">
        <div className="bg-white border border-[#E2E8EE] rounded-2xl p-8 sm:p-10 text-center space-y-4">
          <h2 className="font-display text-2xl font-bold text-[#132028]">
            Sign in to publish to huything.com
          </h2>
          <p className="text-sm text-[#526370] max-w-md mx-auto leading-relaxed">
            Verified Google accounts can upload games, whole project folders, scripts, and templates or start new discussions in the community forum.
          </p>
          <div className="pt-2">
            <button
              type="button"
              onClick={signInWithGoogle}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-[#2A9294] hover:bg-[#22797B] rounded-lg transition-colors cursor-pointer"
            >
              Sign In with Google
            </button>
          </div>
        </div>
      </section>
    );
  }

  const authorName =
    profile?.displayName || user.displayName || 'Community Member';

  const applyDefaultsFromPackage = (
    rawDisplayName: string,
    payload: UploadedBlobPackage
  ) => {
    const nextTitle = buildAutoTitle(rawDisplayName);
    const nextSummary = payload.isFolderArchive
      ? `Public folder archive ${payload.fileName} (${payload.fileCount?.toLocaleString() || 'multiple'} files, ${payload.sizeLabel}).`
      : `Public download package ${payload.fileName} (${payload.sizeLabel}) shared on huything.com.`;
    const nextDescription = payload.isFolderArchive
      ? `Downloadable ZIP folder archive containing ${payload.fileCount?.toLocaleString() || 'multiple'} files (${payload.sizeLabel}). Inspect included files and verify the SHA-256 checksum from the package details.`
      : `Uploaded file ${payload.fileName} (${payload.sizeLabel}) published directly to the huything.com public downloads directory with SHA-256 integrity verification.`;

    if (!itemTitle.trim() || itemTitle === autoFilledRef.current.title) {
      setItemTitle(nextTitle);
      autoFilledRef.current.title = nextTitle;
    }
    if (!itemSummary.trim() || itemSummary === autoFilledRef.current.summary) {
      setItemSummary(nextSummary.slice(0, FIELD_LIMITS.item.summary.maxLength));
      autoFilledRef.current.summary = nextSummary.slice(
        0,
        FIELD_LIMITS.item.summary.maxLength
      );
    }
    if (
      !itemDescription.trim() ||
      itemDescription === autoFilledRef.current.description
    ) {
      setItemDescription(
        nextDescription.slice(0, FIELD_LIMITS.item.description.maxLength)
      );
      autoFilledRef.current.description = nextDescription.slice(
        0,
        FIELD_LIMITS.item.description.maxLength
      );
    }
  };

  const processSingleFile = async (file: File) => {
    setError(null);
    setReadingFile(true);
    setUploadStatusText('Preparing file...');
    try {
      const payload = await prepareSingleFileForUpload(file);
      setUploadedPackage(payload);
      setItemFileName(payload.fileName);
      applyDefaultsFromPackage(file.name, payload);
    } catch (err) {
      setError(
        formatPublishError(err, 'Unable to read selected file.')
      );
    } finally {
      setReadingFile(false);
      setUploadStatusText('');
    }
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      await processSingleFile(file);
    }
  };

  const handleFolderChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setError(null);
    setReadingFile(true);
    setUploadStatusText(`Compressing ${files.length.toLocaleString()} files...`);
    try {
      const { folderName, entries } = collectDirectoryInputFiles(files);
      const payload = await packageFolderAsZip(folderName, entries, (pct) => {
        setUploadStatusText(
          `Compressing ${entries.length.toLocaleString()} files (${pct}%)...`
        );
      });
      setUploadedPackage(payload);
      setItemFileName(payload.fileName);
      applyDefaultsFromPackage(folderName, payload);
    } catch (err) {
      setError(
        formatPublishError(err, 'Unable to package folder.')
      );
    } finally {
      setReadingFile(false);
      setUploadStatusText('');
    }
  };

  const handleDrop = async (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDraggingFile(false);
    setError(null);
    setReadingFile(true);
    setUploadStatusText('Inspecting dropped files or folder...');

    try {
      const dropped = await collectDroppedEntries(e.dataTransfer);
      if (dropped.entries.length === 0) {
        throw new Error('No uploadable files found in drop.');
      }

      if (dropped.isFolderDrop) {
        const payload = await packageFolderAsZip(
          dropped.folderName,
          dropped.entries,
          (pct) => {
            setUploadStatusText(
              `Compressing ${dropped.entries.length.toLocaleString()} files (${pct}%)...`
            );
          }
        );
        setUploadedPackage(payload);
        setItemFileName(payload.fileName);
        applyDefaultsFromPackage(dropped.folderName, payload);
      } else {
        await processSingleFile(dropped.entries[0].file);
      }
    } catch (err) {
      setError(
        formatPublishError(err, 'Unable to read dropped upload.')
      );
    } finally {
      setReadingFile(false);
      setUploadStatusText('');
    }
  };

  const clearUploadedPackage = () => {
    setUploadedPackage(null);
    setUploadPercent(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (folderInputRef.current) folderInputRef.current.value = '';
  };

  const handleCreateItem = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!user.emailVerified) {
      setError('A verified Google email address is required before publishing.');
      return;
    }

    if (!uploadedPackage && !itemContent.trim()) {
      setError('Please upload a file or folder, or paste inline package contents.');
      return;
    }

    const effectiveFileName =
      itemFileName.trim() || uploadedPackage?.fileName || 'package.txt';
    const effectiveTitle =
      itemTitle.trim() || buildAutoTitle(effectiveFileName);
    const effectiveSummary =
      itemSummary.trim() ||
      (uploadedPackage
        ? `Public download package ${effectiveFileName} (${uploadedPackage.sizeLabel}).`
        : '');
    const effectiveDescription =
      itemDescription.trim() ||
      (uploadedPackage
        ? `Uploaded file ${effectiveFileName} (${uploadedPackage.sizeLabel}) published to the huything.com public downloads directory.`
        : '');
    const effectiveVersion = itemVersion.trim() || '1.0.0';

    if (effectiveTitle.length < FIELD_LIMITS.item.title.minLength) {
      setError('Title must be at least 3 characters.');
      return;
    }
    if (effectiveSummary.length < FIELD_LIMITS.item.summary.minLength) {
      setError('Short summary must be at least 10 characters.');
      return;
    }
    if (effectiveDescription.length < FIELD_LIMITS.item.description.minLength) {
      setError('Full description must be at least 10 characters.');
      return;
    }
    if (!FIELD_LIMITS.item.version.pattern.test(effectiveVersion)) {
      setError('Version may only contain letters, numbers, dots, underscores, or hyphens.');
      return;
    }

    if (
      itemExternalUrl.trim() &&
      !itemExternalUrl.trim().startsWith('https://')
    ) {
      setError('External mirror URL must start with https://');
      return;
    }

    setSubmitting(true);
    setUploadPercent(uploadedPackage ? 0 : null);
    try {
      const idToken = uploadedPackage ? await user.getIdToken(true) : undefined;
      const created = await createDownloadItem({
        title: effectiveTitle,
        summary: effectiveSummary,
        description: effectiveDescription,
        category: itemCategory,
        version: effectiveVersion,
        fileName: effectiveFileName,
        license: itemLicense,
        packageContent: itemContent,
        externalUrl: itemExternalUrl,
        accentColor: itemAccent,
        authorId: user.uid,
        authorName,
        uploadedPackage,
        idToken,
        onUploadProgress: (pct) => setUploadPercent(pct),
      });
      onItemCreated(created);
    } catch (err) {
      setError(formatPublishError(err, 'Unable to publish item.'));
    } finally {
      setSubmitting(false);
      setUploadPercent(null);
    }
  };

  const handleCreateThread = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!user.emailVerified) {
      setError('A verified Google email address is required before posting.');
      return;
    }
    if (threadTitle.trim().length < FIELD_LIMITS.thread.title.minLength) {
      setError('Thread title must be at least 4 characters.');
      return;
    }
    if (threadBody.trim().length < FIELD_LIMITS.thread.body.minLength) {
      setError('Message body must be at least 10 characters.');
      return;
    }

    setSubmitting(true);

    const linkedItem = existingItems.find((i) => i.id === linkedItemId);
    try {
      const created = await createForumThread({
        title: threadTitle,
        body: threadBody,
        category: threadCategory,
        linkedItemId: linkedItem ? linkedItem.id : '',
        linkedItemTitle: linkedItem ? linkedItem.title : '',
        authorId: user.uid,
        authorName,
      });
      onThreadCreated(created);
    } catch (err) {
      setError(formatPublishError(err, 'Unable to post thread.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="max-w-[820px] mx-auto px-4 sm:px-6 py-10 space-y-6">
      <div>
        <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#132028]">
          Publish to Community
        </h2>
        <p className="mt-1 text-sm text-[#526370]">
          Upload any file or whole folder, or start a forum topic as{' '}
          <span className="font-medium text-[#132028]">{authorName}</span>.
        </p>
      </div>

      {/* Mode Switcher */}
      <div className="inline-flex items-center gap-1 p-1 bg-[#EDF2F6] rounded-xl">
        <button
          type="button"
          onClick={() => {
            setMode('item');
            setError(null);
          }}
          className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            mode === 'item'
              ? 'bg-white text-[#132028] shadow-xs'
              : 'text-[#526370] hover:text-[#132028]'
          }`}
        >
          Upload Game or Folder
        </button>
        <button
          type="button"
          onClick={() => {
            setMode('thread');
            setError(null);
          }}
          className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            mode === 'thread'
              ? 'bg-white text-[#132028] shadow-xs'
              : 'text-[#526370] hover:text-[#132028]'
          }`}
        >
          Start Forum Thread
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="p-4 text-sm text-[#B42318] bg-[#FEF3F2] border border-[#FECDCA] rounded-xl"
        >
          {error}
        </div>
      )}

      {mode === 'item' ? (
        <form
          noValidate
          onSubmit={handleCreateItem}
          className="bg-white border border-[#E2E8EE] rounded-2xl p-6 sm:p-8 space-y-5"
        >
          {/* File & Folder Upload Dropzone */}
          <div>
            <label className="block text-xs font-semibold text-[#132028] mb-2">
              Upload Any File or Whole Folder (unlimited file count &amp; size)
            </label>
            <input
              ref={fileInputRef}
              type="file"
              onChange={handleFileChange}
              className="sr-only"
              id="publish-file-upload"
            />
            <input
              ref={folderInputRef}
              type="file"
              multiple
              onChange={handleFolderChange}
              className="sr-only"
              id="publish-folder-upload"
            />

            {!uploadedPackage ? (
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDraggingFile(true);
                }}
                onDragLeave={() => setDraggingFile(false)}
                onDrop={handleDrop}
                className={`border border-dashed rounded-xl p-6 text-center transition-colors ${
                  draggingFile
                    ? 'border-[#2A9294] bg-[#EEF7F7]'
                    : 'border-[#CBD6DF] bg-[#F8FAFB] hover:border-[#2A9294]'
                }`}
              >
                <div className="flex items-center justify-center gap-3 text-[#2A9294]">
                  <FileUp className="w-6 h-6" />
                  <FolderUp className="w-6 h-6" />
                </div>
                <p className="mt-2.5 text-sm font-medium text-[#132028]">
                  {readingFile
                    ? uploadStatusText || 'Processing upload...'
                    : 'Drag and drop any file or an entire folder here'}
                </p>
                <p className="mt-1 text-xs text-[#526370]">
                  Folders are archived into a downloadable .zip preserving all subfolders (node_modules and .git skipped automatically).
                </p>
                <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    disabled={readingFile}
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#132028] hover:bg-[#1F3340] rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <FileUp className="w-3.5 h-3.5" />
                    <span>Select File</span>
                  </button>
                  <button
                    type="button"
                    disabled={readingFile}
                    onClick={() => folderInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#2A9294] hover:bg-[#22797B] rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <FolderUp className="w-3.5 h-3.5" />
                    <span>Select Folder</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="border border-[#BCE0E0] bg-[#EEF7F7] rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between gap-4">
                  <div className="min-w-0 space-y-1">
                    <p className="text-sm font-semibold text-[#132028] truncate">
                      {uploadedPackage.fileName}
                    </p>
                    <p className="font-mono text-xs text-[#364754] tabular-nums truncate">
                      {uploadedPackage.isFolderArchive && uploadedPackage.fileCount
                        ? `${uploadedPackage.fileCount.toLocaleString()} files archived · `
                        : ''}
                      {uploadedPackage.sizeLabel} · Ready to publish to public downloads
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={clearUploadedPackage}
                    aria-label="Remove uploaded package"
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-[#132028] bg-white border border-[#D4DFE7] hover:bg-[#F8FAFB] rounded-lg cursor-pointer shrink-0 disabled:opacity-50"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>Remove</span>
                  </button>
                </div>

                {uploadedPackage.isFolderArchive && (
                  <pre className="p-3 bg-white border border-[#D4DFE7] rounded-lg font-mono text-[11px] text-[#364754] leading-relaxed max-h-36 overflow-y-auto">
                    {uploadedPackage.previewText}
                  </pre>
                )}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#132028] mb-1.5">
                Title
              </label>
              <input
                type="text"
                maxLength={FIELD_LIMITS.item.title.maxLength}
                value={itemTitle}
                onChange={(e) => setItemTitle(e.target.value)}
                placeholder="e.g. Retro Block Runner HTML5"
                className="w-full px-3.5 py-2.5 text-sm bg-[#F8FAFB] border border-[#D4DFE7] rounded-lg text-[#132028] focus:outline-none focus:border-[#2A9294]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#132028] mb-1.5">
                Category
              </label>
              <select
                value={itemCategory}
                onChange={(e) => setItemCategory(e.target.value as ItemCategory)}
                className="w-full px-3.5 py-2.5 text-sm bg-[#F8FAFB] border border-[#D4DFE7] rounded-lg text-[#132028] focus:outline-none focus:border-[#2A9294]"
              >
                {ITEM_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#132028] mb-1.5">
                License
              </label>
              <select
                value={itemLicense}
                onChange={(e) => setItemLicense(e.target.value as LicenseType)}
                className="w-full px-3.5 py-2.5 text-sm bg-[#F8FAFB] border border-[#D4DFE7] rounded-lg text-[#132028] focus:outline-none focus:border-[#2A9294]"
              >
                {LICENSE_TYPES.map((lic) => (
                  <option key={lic} value={lic}>
                    {lic}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#132028] mb-1.5">
                Version
              </label>
              <input
                type="text"
                maxLength={FIELD_LIMITS.item.version.maxLength}
                value={itemVersion}
                onChange={(e) => setItemVersion(e.target.value)}
                placeholder="1.0.0"
                className="w-full px-3.5 py-2.5 text-sm font-mono bg-[#F8FAFB] border border-[#D4DFE7] rounded-lg text-[#132028] focus:outline-none focus:border-[#2A9294]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#132028] mb-1.5">
                Download Filename
              </label>
              <input
                type="text"
                maxLength={FIELD_LIMITS.item.fileName.maxLength}
                value={itemFileName}
                onChange={(e) => setItemFileName(e.target.value)}
                placeholder="game-build.zip"
                className="w-full px-3.5 py-2.5 text-sm font-mono bg-[#F8FAFB] border border-[#D4DFE7] rounded-lg text-[#132028] focus:outline-none focus:border-[#2A9294]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#132028] mb-1.5">
              Short Summary (shown on catalog cards)
            </label>
            <input
              type="text"
              maxLength={FIELD_LIMITS.item.summary.maxLength}
              value={itemSummary}
              onChange={(e) => setItemSummary(e.target.value)}
              placeholder="One-sentence overview of your game, folder archive, or utility..."
              className="w-full px-3.5 py-2.5 text-sm bg-[#F8FAFB] border border-[#D4DFE7] rounded-lg text-[#132028] focus:outline-none focus:border-[#2A9294]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#132028] mb-1.5">
              Full Description &amp; Controls / Setup Notes
            </label>
            <textarea
              rows={3}
              maxLength={FIELD_LIMITS.item.description.maxLength}
              value={itemDescription}
              onChange={(e) => setItemDescription(e.target.value)}
              placeholder="System requirements, how to play or run, and release notes..."
              className="w-full px-3.5 py-2.5 text-sm bg-[#F8FAFB] border border-[#D4DFE7] rounded-lg text-[#132028] focus:outline-none focus:border-[#2A9294]"
            />
          </div>

          {!uploadedPackage && (
            <div>
              <label className="block text-xs font-semibold text-[#132028] mb-1.5">
                Or Paste Inline Package Contents / Release Manifest
              </label>
              <textarea
                rows={5}
                maxLength={FIELD_LIMITS.item.packageContent.maxLength}
                value={itemContent}
                onChange={(e) => setItemContent(e.target.value)}
                placeholder="Paste HTML/JS game code, script, config, or release manifest if not uploading a file or folder above..."
                className="w-full px-3.5 py-2.5 text-xs font-mono bg-[#17252E] text-[#E6EEF3] border border-[#2C3F4D] rounded-lg placeholder:text-[#7B92A1] focus:outline-none focus:border-[#2A9294]"
              />
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#132028] mb-1.5">
                Optional External HTTPS Mirror URL
              </label>
              <input
                type="url"
                maxLength={FIELD_LIMITS.item.externalUrl.maxLength}
                value={itemExternalUrl}
                onChange={(e) => setItemExternalUrl(e.target.value)}
                placeholder="https://example.com/game-build.zip"
                className="w-full px-3.5 py-2.5 text-sm bg-[#F8FAFB] border border-[#D4DFE7] rounded-lg text-[#132028] focus:outline-none focus:border-[#2A9294]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#132028] mb-1.5">
                Card Artwork Tone
              </label>
              <div className="flex items-center gap-2 pt-1 flex-wrap">
                {ACCENT_COLORS.map((tone) => (
                  <button
                    key={tone}
                    type="button"
                    onClick={() => setItemAccent(tone)}
                    className={`px-3 py-1.5 text-xs font-medium capitalize rounded-lg border cursor-pointer ${
                      itemAccent === tone
                        ? 'bg-[#132028] text-white border-[#132028]'
                        : 'bg-white text-[#526370] border-[#D4DFE7] hover:text-[#132028]'
                    }`}
                  >
                    {tone}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {uploadPercent !== null && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs text-[#526370] font-mono tabular-nums">
                <span>Uploading package...</span>
                <span>{uploadPercent}%</span>
              </div>
              <div className="w-full h-2 bg-[#E9EFF4] rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#2A9294] transition-all duration-150"
                  style={{ width: `${uploadPercent}%` }}
                />
              </div>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="p-3.5 text-sm text-[#B42318] bg-[#FEF3F2] border border-[#FECDCA] rounded-xl"
            >
              {error}
            </div>
          )}

          <div className="pt-2 flex items-center justify-between gap-4">
            <p className="text-xs text-[#526370]">
              Published packages appear immediately in Public Downloads.
            </p>
            <button
              type="submit"
              disabled={submitting || readingFile}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-[#2A9294] hover:bg-[#22797B] rounded-lg transition-colors disabled:opacity-50 cursor-pointer shrink-0"
            >
              {submitting
                ? uploadPercent !== null
                  ? `Uploading (${uploadPercent}%)...`
                  : 'Publishing...'
                : 'Publish Download'}
            </button>
          </div>
        </form>
      ) : (
        <form
          noValidate
          onSubmit={handleCreateThread}
          className="bg-white border border-[#E2E8EE] rounded-2xl p-6 sm:p-8 space-y-5"
        >
          <div>
            <label className="block text-xs font-semibold text-[#132028] mb-1.5">
              Thread Title
            </label>
            <input
              type="text"
              maxLength={FIELD_LIMITS.thread.title.maxLength}
              value={threadTitle}
              onChange={(e) => setThreadTitle(e.target.value)}
              placeholder="Summarize your question, showcase, or request..."
              className="w-full px-3.5 py-2.5 text-sm bg-[#F8FAFB] border border-[#D4DFE7] rounded-lg text-[#132028] focus:outline-none focus:border-[#2A9294]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#132028] mb-1.5">
                Forum Topic
              </label>
              <select
                value={threadCategory}
                onChange={(e) =>
                  setThreadCategory(e.target.value as ForumCategory)
                }
                className="w-full px-3.5 py-2.5 text-sm bg-[#F8FAFB] border border-[#D4DFE7] rounded-lg text-[#132028] focus:outline-none focus:border-[#2A9294]"
              >
                {FORUM_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#132028] mb-1.5">
                Link a Download Item (Optional)
              </label>
              <select
                value={linkedItemId}
                onChange={(e) => setLinkedItemId(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-[#F8FAFB] border border-[#D4DFE7] rounded-lg text-[#132028] focus:outline-none focus:border-[#2A9294]"
              >
                <option value="">None</option>
                {existingItems
                  .filter((i) => !i.isStarterPreview)
                  .map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.title} (v{item.version})
                    </option>
                  ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#132028] mb-1.5">
              Message Body
            </label>
            <textarea
              rows={7}
              maxLength={FIELD_LIMITS.thread.body.maxLength}
              value={threadBody}
              onChange={(e) => setThreadBody(e.target.value)}
              placeholder="Include context, steps to reproduce, or links to games and packages you tried..."
              className="w-full px-3.5 py-2.5 text-sm bg-[#F8FAFB] border border-[#D4DFE7] rounded-lg text-[#132028] focus:outline-none focus:border-[#2A9294]"
            />
          </div>

          {error && (
            <div
              role="alert"
              className="p-3.5 text-sm text-[#B42318] bg-[#FEF3F2] border border-[#FECDCA] rounded-xl"
            >
              {error}
            </div>
          )}

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-[#2A9294] hover:bg-[#22797B] rounded-lg transition-colors disabled:opacity-50 cursor-pointer"
            >
              {submitting ? 'Posting...' : 'Post Forum Thread'}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
