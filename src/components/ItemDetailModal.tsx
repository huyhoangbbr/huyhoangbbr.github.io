import {
  ArrowUp,
  Bookmark,
  Check,
  Copy,
  Download,
  ExternalLink,
  Trash2,
  X,
} from 'lucide-react';
import { FormEvent, useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { formatRelativeDate } from '../lib/downloadHelper';
import {
  addItemComment,
  fetchItemComments,
} from '../lib/firestoreService';
import { DownloadItem, FIELD_LIMITS, ItemComment } from '../types';
import { ItemCoverArt } from './ItemCoverArt';

interface ItemDetailModalProps {
  item: DownloadItem | null;
  isUpvoted: boolean;
  isBookmarked: boolean;
  onClose: () => void;
  onDownload: (item: DownloadItem) => Promise<void>;
  onToggleUpvote: (item: DownloadItem) => Promise<void>;
  onToggleBookmark: (item: DownloadItem) => Promise<void>;
  onDeleteItem: (item: DownloadItem) => Promise<void>;
  onCommentAdded: (itemId: string) => void;
}

export function ItemDetailModal({
  item,
  isUpvoted,
  isBookmarked,
  onClose,
  onDownload,
  onToggleUpvote,
  onToggleBookmark,
  onDeleteItem,
  onCommentAdded,
}: ItemDetailModalProps) {
  const { user, profile, isAdmin, signInWithGoogle } = useAuth();
  const [comments, setComments] = useState<ItemComment[]>([]);
  const [loadingComments, setLoadingComments] = useState(false);
  const [commentBody, setCommentBody] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [commentError, setCommentError] = useState<string | null>(null);
  const [copiedHash, setCopiedHash] = useState(false);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  useEffect(() => {
    if (!item || item.isStarterPreview) {
      setComments([]);
      return;
    }
    let active = true;
    setLoadingComments(true);
    fetchItemComments(item.id)
      .then((list) => {
        if (active) setComments(list);
      })
      .catch((err) => {
        console.error('Failed to fetch item comments:', err);
      })
      .finally(() => {
        if (active) setLoadingComments(false);
      });
    return () => {
      active = false;
    };
  }, [item]);

  if (!item) return null;

  const canDelete =
    !item.isStarterPreview &&
    user &&
    (item.authorId === user.uid || isAdmin);

  const handleCopyChecksum = async () => {
    try {
      await navigator.clipboard.writeText(item.checksum);
      setCopiedHash(true);
      setTimeout(() => setCopiedHash(false), 1800);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  const handlePostComment = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || !user.emailVerified || item.isStarterPreview) return;
    setCommentError(null);
    setSubmitting(true);
    try {
      const created = await addItemComment(
        item.id,
        user.uid,
        profile?.displayName || user.displayName || 'Member',
        commentBody
      );
      setComments((prev) => [...prev, created]);
      setCommentBody('');
      onCommentAdded(item.id);
    } catch (err) {
      setCommentError(
        err instanceof Error ? err.message : 'Unable to post comment.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#132028]/50 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="item-modal-title"
        className="w-full max-w-3xl bg-white border border-[#E2E8EE] rounded-2xl overflow-hidden my-auto max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top bar */}
        <div className="px-6 py-4 border-b border-[#E2E8EE] flex items-center justify-between gap-4 bg-[#F8FAFB]">
          <div className="flex items-center gap-2 text-xs text-[#526370] truncate">
            <span>{item.category}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">v{item.version}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{item.fileSizeLabel}</span>
            <span aria-hidden="true">·</span>
            <span>{item.license}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close item details"
            className="p-1.5 text-[#526370] hover:text-[#132028] hover:bg-[#E9EFF4] rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="overflow-y-auto p-6 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
            <div className="md:col-span-5 rounded-xl overflow-hidden border border-[#E2E8EE]">
              <ItemCoverArt
                category={item.category}
                accentColor={item.accentColor}
                fileName={item.fileName}
                version={item.version}
              />
            </div>

            <div className="md:col-span-7 space-y-3">
              <h2
                id="item-modal-title"
                className="font-display text-2xl font-bold text-[#132028] tracking-tight"
              >
                {item.title}
              </h2>
              <p className="text-xs text-[#526370]">
                By <span className="font-medium text-[#132028]">{item.authorName}</span>
                {' · '}
                Updated {formatRelativeDate(item.updatedAt)}
              </p>
              <p className="text-sm text-[#364754] leading-relaxed">
                {item.description}
              </p>

              {/* Actions */}
              <div className="pt-2 flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => onDownload(item)}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#2A9294] hover:bg-[#22797B] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Download {item.fileName}</span>
                </button>

                {item.externalUrl && item.externalUrl.startsWith('https://') && (
                  <a
                    href={item.externalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-[#132028] bg-[#F1F5F8] hover:bg-[#E5ECF1] rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    <span>Mirror Link</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}

                <button
                  type="button"
                  disabled={Boolean(item.isStarterPreview)}
                  onClick={() => onToggleUpvote(item)}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium rounded-lg border transition-colors tabular-nums cursor-pointer disabled:opacity-50 ${
                    isUpvoted
                      ? 'bg-[#2A9294]/10 border-[#2A9294]/40 text-[#1F7072]'
                      : 'bg-white border-[#D4DFE7] text-[#132028] hover:bg-[#F8FAFB]'
                  }`}
                >
                  <ArrowUp className="w-4 h-4" />
                  <span className="font-mono">{item.upvoteCount}</span>
                </button>

                <button
                  type="button"
                  disabled={Boolean(item.isStarterPreview)}
                  onClick={() => onToggleBookmark(item)}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium rounded-lg border transition-colors cursor-pointer disabled:opacity-50 ${
                    isBookmarked
                      ? 'bg-[#FBF6E8] border-[#EAD9A8] text-[#8E6514]'
                      : 'bg-white border-[#D4DFE7] text-[#132028] hover:bg-[#F8FAFB]'
                  }`}
                >
                  <Bookmark
                    className="w-4 h-4"
                    fill={isBookmarked ? 'currentColor' : 'none'}
                  />
                  <span>{isBookmarked ? 'Saved' : 'Save'}</span>
                </button>

                {canDelete && (
                  <button
                    type="button"
                    onClick={() => onDeleteItem(item)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-[#B42318] bg-[#FEF3F2] hover:bg-[#FEE4E2] rounded-lg transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>Delete</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Checksum & Package Preview */}
          <div className="border-t border-[#E2E8EE] pt-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#526370]">
                Package Contents &amp; Integrity Checksum
              </span>
              <button
                type="button"
                onClick={handleCopyChecksum}
                className="inline-flex items-center gap-1.5 font-mono text-xs text-[#526370] hover:text-[#132028] cursor-pointer"
              >
                <span>SHA-256: {item.checksum.slice(0, 18)}...</span>
                {copiedHash ? (
                  <Check className="w-3.5 h-3.5 text-[#1E825A]" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
            <pre className="p-4 bg-[#17252E] text-[#E6EEF3] rounded-xl font-mono text-xs leading-relaxed overflow-x-auto max-h-56">
              <code>{item.packageContent}</code>
            </pre>
          </div>

          {/* Item Comments */}
          <div className="border-t border-[#E2E8EE] pt-5 space-y-4">
            <h3 className="font-display text-base font-semibold text-[#132028]">
              Comments ({comments.length})
            </h3>

            {item.isStarterPreview ? (
              <p className="text-sm text-[#526370]">
                Sign in and import the starter pack to enable live community comments on this package.
              </p>
            ) : (
              <>
                {user ? (
                  <form onSubmit={handlePostComment} className="space-y-2.5">
                    <textarea
                      value={commentBody}
                      onChange={(e) => setCommentBody(e.target.value)}
                      maxLength={FIELD_LIMITS.comment.body.maxLength}
                      rows={2}
                      placeholder="Leave feedback, tips, or compatibility notes..."
                      className="w-full px-3.5 py-2.5 text-sm bg-[#F8FAFB] border border-[#D4DFE7] rounded-lg text-[#132028] placeholder:text-[#7E8F9C] focus:outline-none focus:border-[#2A9294]"
                    />
                    {commentError && (
                      <p className="text-xs text-[#B42318]">{commentError}</p>
                    )}
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs text-[#6B7D8B] tabular-nums">
                        {commentBody.length}/{FIELD_LIMITS.comment.body.maxLength}
                      </span>
                      <button
                        type="submit"
                        disabled={submitting || commentBody.trim().length < 2}
                        className="px-4 py-1.5 text-xs font-semibold text-white bg-[#2A9294] hover:bg-[#22797B] rounded-lg transition-colors disabled:opacity-50 cursor-pointer"
                      >
                        {submitting ? 'Posting...' : 'Post Comment'}
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="flex items-center justify-between gap-4 p-3.5 bg-[#F8FAFB] border border-[#E2E8EE] rounded-lg">
                    <span className="text-sm text-[#526370]">
                      Sign in with Google to comment or upvote.
                    </span>
                    <button
                      type="button"
                      onClick={signInWithGoogle}
                      className="px-3.5 py-1.5 text-xs font-semibold text-white bg-[#2A9294] hover:bg-[#22797B] rounded-lg cursor-pointer whitespace-nowrap shrink-0"
                    >
                      Sign In
                    </button>
                  </div>
                )}

                {loadingComments ? (
                  <p className="text-sm text-[#526370]">Loading comments...</p>
                ) : comments.length === 0 ? (
                  <p className="text-sm text-[#526370]">
                    No comments yet. Be the first to leave a note.
                  </p>
                ) : (
                  <ul className="divide-y divide-[#EFF3F6]">
                    {comments.map((comment) => (
                      <li key={comment.id} className="py-3.5 space-y-1">
                        <div className="flex items-center gap-2 text-xs text-[#526370]">
                          <span className="font-semibold text-[#132028]">
                            {comment.authorName}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{formatRelativeDate(comment.createdAt)}</span>
                        </div>
                        <p className="text-sm text-[#364754] leading-relaxed whitespace-pre-wrap">
                          {comment.body}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
