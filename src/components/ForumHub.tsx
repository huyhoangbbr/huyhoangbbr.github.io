import {
  ArrowLeft,
  ArrowUp,
  Bookmark,
  CheckCircle2,
  Lock,
  MessageSquare,
  Package,
  Search,
  Trash2,
} from 'lucide-react';
import { FormEvent, useEffect, useMemo, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { formatRelativeDate } from '../lib/downloadHelper';
import {
  addThreadReply,
  fetchThreadReplies,
  toggleAcceptedReply,
} from '../lib/firestoreService';
import {
  FIELD_LIMITS,
  FORUM_CATEGORIES,
  ForumCategory,
  ForumReply,
  ForumThread,
  ThreadStatus,
} from '../types';

interface ForumHubProps {
  threads: ForumThread[];
  loading: boolean;
  selectedThread: ForumThread | null;
  bookmarkedIds: Set<string>;
  upvotedIds: Set<string>;
  onSelectThread: (thread: ForumThread | null) => void;
  onToggleUpvote: (thread: ForumThread) => Promise<void>;
  onToggleBookmark: (thread: ForumThread) => Promise<void>;
  onUpdateStatus: (thread: ForumThread, status: ThreadStatus) => Promise<void>;
  onDeleteThread: (thread: ForumThread) => Promise<void>;
  onReplyAdded: (threadId: string) => void;
  onOpenLinkedItem: (itemId: string) => void;
  onGoNewThread: () => void;
}

type ForumSort = 'newest' | 'upvotes' | 'replies';

export function ForumHub({
  threads,
  loading,
  selectedThread,
  bookmarkedIds,
  upvotedIds,
  onSelectThread,
  onToggleUpvote,
  onToggleBookmark,
  onUpdateStatus,
  onDeleteThread,
  onReplyAdded,
  onOpenLinkedItem,
  onGoNewThread,
}: ForumHubProps) {
  const { user, profile, isAdmin, signInWithGoogle } = useAuth();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<'All' | ForumCategory>('All');
  const [sortBy, setSortBy] = useState<ForumSort>('newest');

  const [replies, setReplies] = useState<ForumReply[]>([]);
  const [loadingReplies, setLoadingReplies] = useState(false);
  const [replyBody, setReplyBody] = useState('');
  const [submittingReply, setSubmittingReply] = useState(false);
  const [replyError, setReplyError] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedThread || selectedThread.isStarterPreview) {
      setReplies([]);
      return;
    }
    let active = true;
    setLoadingReplies(true);
    fetchThreadReplies(selectedThread.id)
      .then((list) => {
        if (active) setReplies(list);
      })
      .catch((err) => {
        console.error('Failed to fetch replies:', err);
      })
      .finally(() => {
        if (active) setLoadingReplies(false);
      });
    return () => {
      active = false;
    };
  }, [selectedThread]);

  const filteredThreads = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = threads.filter((t) => {
      const catMatch = category === 'All' || t.category === category;
      if (!catMatch) return false;
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        t.body.toLowerCase().includes(q) ||
        t.authorName.toLowerCase().includes(q) ||
        t.linkedItemTitle.toLowerCase().includes(q)
      );
    });

    if (sortBy === 'upvotes') {
      return [...list].sort((a, b) => b.upvoteCount - a.upvoteCount);
    }
    if (sortBy === 'replies') {
      return [...list].sort((a, b) => b.replyCount - a.replyCount);
    }
    return list;
  }, [threads, search, category, sortBy]);

  const handleSubmitReply = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedThread || !user || !user.emailVerified || selectedThread.isStarterPreview) {
      return;
    }
    setReplyError(null);
    setSubmittingReply(true);
    try {
      const created = await addThreadReply(
        selectedThread.id,
        user.uid,
        profile?.displayName || user.displayName || 'Member',
        replyBody
      );
      setReplies((prev) => [...prev, created]);
      setReplyBody('');
      onReplyAdded(selectedThread.id);
    } catch (err) {
      setReplyError(
        err instanceof Error ? err.message : 'Unable to post reply.'
      );
    } finally {
      setSubmittingReply(false);
    }
  };

  const handleToggleAccepted = async (reply: ForumReply) => {
    if (!selectedThread || !user) return;
    const canMark =
      selectedThread.authorId === user.uid || isAdmin;
    if (!canMark) return;
    const nextVal = !reply.isAcceptedAnswer;
    await toggleAcceptedReply(selectedThread.id, reply.id, nextVal);
    setReplies((prev) =>
      prev.map((r) =>
        r.id === reply.id ? { ...r, isAcceptedAnswer: nextVal } : r
      )
    );
  };

  // Thread Detail View
  if (selectedThread) {
    const isUpvoted = upvotedIds.has(selectedThread.id);
    const isBookmarked = bookmarkedIds.has(selectedThread.id);
    const isAuthor = Boolean(user && selectedThread.authorId === user.uid);
    const canManage = !selectedThread.isStarterPreview && (isAuthor || isAdmin);
    const canMarkAccepted =
      !selectedThread.isStarterPreview && Boolean(user && (isAuthor || isAdmin));

    return (
      <section className="max-w-[960px] mx-auto px-4 sm:px-6 py-10 space-y-6">
        <button
          type="button"
          onClick={() => onSelectThread(null)}
          className="inline-flex items-center gap-2 text-sm font-medium text-[#526370] hover:text-[#132028] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Forum</span>
        </button>

        <article className="bg-white border border-[#E2E8EE] rounded-2xl p-6 sm:p-8 space-y-5">
          {/* Unboxed metadata header */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#526370]">
              <span className="font-medium text-[#2A9294]">{selectedThread.category}</span>
              <span aria-hidden="true">·</span>
              <span>By {selectedThread.authorName}</span>
              <span aria-hidden="true">·</span>
              <span>{formatRelativeDate(selectedThread.createdAt)}</span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 font-medium text-[#132028]">
                {selectedThread.status === 'resolved' && (
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#1E825A]" />
                )}
                {selectedThread.status === 'locked' && (
                  <Lock className="w-3.5 h-3.5 text-[#526370]" />
                )}
                <span className="capitalize">{selectedThread.status}</span>
              </span>
            </div>

            {canManage && (
              <div className="flex items-center gap-2">
                {selectedThread.status !== 'locked' && (
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateStatus(
                        selectedThread,
                        selectedThread.status === 'resolved' ? 'open' : 'resolved'
                      )
                    }
                    className="px-3 py-1.5 text-xs font-medium text-[#132028] bg-[#F1F5F8] hover:bg-[#E5ECF1] rounded-lg transition-colors cursor-pointer"
                  >
                    {selectedThread.status === 'resolved'
                      ? 'Reopen Thread'
                      : 'Mark Resolved'}
                  </button>
                )}
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateStatus(
                        selectedThread,
                        selectedThread.status === 'locked' ? 'open' : 'locked'
                      )
                    }
                    className="px-3 py-1.5 text-xs font-medium text-[#132028] bg-[#F1F5F8] hover:bg-[#E5ECF1] rounded-lg transition-colors cursor-pointer"
                  >
                    {selectedThread.status === 'locked' ? 'Unlock' : 'Lock'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onDeleteThread(selectedThread)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-[#B42318] bg-[#FEF3F2] hover:bg-[#FEE4E2] rounded-lg transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete</span>
                </button>
              </div>
            )}
          </div>

          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#132028] tracking-tight text-balance">
            {selectedThread.title}
          </h1>

          {selectedThread.linkedItemId && selectedThread.linkedItemTitle && (
            <div>
              <button
                type="button"
                onClick={() => onOpenLinkedItem(selectedThread.linkedItemId)}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-[#132028] bg-[#F8FAFB] border border-[#D4DFE7] hover:border-[#2A9294] rounded-lg transition-colors cursor-pointer"
              >
                <Package className="w-3.5 h-3.5 text-[#2A9294]" />
                <span>Linked Download: {selectedThread.linkedItemTitle}</span>
              </button>
            </div>
          )}

          <div className="text-[15px] text-[#364754] leading-relaxed whitespace-pre-wrap pt-1">
            {selectedThread.body}
          </div>

          <div className="pt-4 border-t border-[#EFF3F6] flex items-center gap-3">
            <button
              type="button"
              disabled={Boolean(selectedThread.isStarterPreview)}
              onClick={() => onToggleUpvote(selectedThread)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-lg border transition-colors tabular-nums cursor-pointer disabled:opacity-50 ${
                isUpvoted
                  ? 'bg-[#2A9294]/10 border-[#2A9294]/40 text-[#1F7072]'
                  : 'bg-white border-[#D4DFE7] text-[#132028] hover:bg-[#F8FAFB]'
              }`}
            >
              <ArrowUp className="w-3.5 h-3.5" />
              <span className="font-mono">{selectedThread.upvoteCount}</span>
              <span>Upvote</span>
            </button>

            <button
              type="button"
              disabled={Boolean(selectedThread.isStarterPreview)}
              onClick={() => onToggleBookmark(selectedThread)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer disabled:opacity-50 ${
                isBookmarked
                  ? 'bg-[#FBF6E8] border-[#EAD9A8] text-[#8E6514]'
                  : 'bg-white border-[#D4DFE7] text-[#132028] hover:bg-[#F8FAFB]'
              }`}
            >
              <Bookmark
                className="w-3.5 h-3.5"
                fill={isBookmarked ? 'currentColor' : 'none'}
              />
              <span>{isBookmarked ? 'Saved' : 'Save Thread'}</span>
            </button>
          </div>
        </article>

        {/* Replies Section */}
        <div className="bg-white border border-[#E2E8EE] rounded-2xl p-6 sm:p-8 space-y-5">
          <h2 className="font-display text-lg font-semibold text-[#132028]">
            Replies ({replies.length})
          </h2>

          {selectedThread.isStarterPreview ? (
            <p className="text-sm text-[#526370]">
              Import the starter pack from the Downloads tab after signing in to enable live replies on this thread.
            </p>
          ) : (
            <>
              {selectedThread.status === 'locked' ? (
                <p className="text-sm text-[#526370] p-3.5 bg-[#F8FAFB] border border-[#E2E8EE] rounded-lg">
                  This thread has been locked by a moderator and is no longer accepting new replies.
                </p>
              ) : user ? (
                <form onSubmit={handleSubmitReply} className="space-y-3">
                  <textarea
                    value={replyBody}
                    onChange={(e) => setReplyBody(e.target.value)}
                    maxLength={FIELD_LIMITS.reply.body.maxLength}
                    rows={3}
                    placeholder="Share a helpful answer, snippet, or follow-up..."
                    className="w-full px-3.5 py-2.5 text-sm bg-[#F8FAFB] border border-[#D4DFE7] rounded-lg text-[#132028] placeholder:text-[#7E8F9C] focus:outline-none focus:border-[#2A9294]"
                  />
                  {replyError && (
                    <p className="text-xs text-[#B42318]">{replyError}</p>
                  )}
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs text-[#6B7D8B] tabular-nums">
                      {replyBody.length}/{FIELD_LIMITS.reply.body.maxLength}
                    </span>
                    <button
                      type="submit"
                      disabled={submittingReply || replyBody.trim().length < 2}
                      className="px-4 py-2 text-xs font-semibold text-white bg-[#2A9294] hover:bg-[#22797B] rounded-lg transition-colors disabled:opacity-50 cursor-pointer"
                    >
                      {submittingReply ? 'Posting...' : 'Post Reply'}
                    </button>
                  </div>
                </form>
              ) : (
                <div className="flex items-center justify-between gap-4 p-4 bg-[#F8FAFB] border border-[#E2E8EE] rounded-lg">
                  <span className="text-sm text-[#526370]">
                    Sign in with Google to join the conversation.
                  </span>
                  <button
                    type="button"
                    onClick={signInWithGoogle}
                    className="px-4 py-2 text-xs font-semibold text-white bg-[#2A9294] hover:bg-[#22797B] rounded-lg cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Sign In
                  </button>
                </div>
              )}

              {loadingReplies ? (
                <p className="text-sm text-[#526370]">Loading replies...</p>
              ) : replies.length === 0 ? (
                <p className="text-sm text-[#526370]">
                  No replies yet. Start the discussion above.
                </p>
              ) : (
                <ul className="divide-y divide-[#EFF3F6]">
                  {replies.map((reply) => (
                    <li key={reply.id} className="py-4 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-xs text-[#526370]">
                          <span className="font-semibold text-[#132028]">
                            {reply.authorName}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{formatRelativeDate(reply.createdAt)}</span>
                          {reply.isAcceptedAnswer && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-1 font-semibold text-[#1E825A]">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>Accepted Answer</span>
                              </span>
                            </>
                          )}
                        </div>

                        {canMarkAccepted && (
                          <button
                            type="button"
                            onClick={() => handleToggleAccepted(reply)}
                            className="text-xs font-medium text-[#526370] hover:text-[#1E825A] transition-colors cursor-pointer"
                          >
                            {reply.isAcceptedAnswer
                              ? 'Unmark Answer'
                              : 'Mark as Answer'}
                          </button>
                        )}
                      </div>
                      <p className="text-sm text-[#364754] leading-relaxed whitespace-pre-wrap">
                        {reply.body}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </div>
      </section>
    );
  }

  // Thread Index View
  return (
    <section className="max-w-[1200px] mx-auto px-4 sm:px-6 py-10">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#132028]">
            Community Forum
          </h2>
          <p className="mt-1 text-sm text-[#526370]">
            Ask implementation questions, share workflows, or request new community tools.
          </p>
        </div>

        <button
          type="button"
          onClick={onGoNewThread}
          className="px-4 py-2 text-sm font-medium text-white bg-[#2A9294] hover:bg-[#22797B] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start md:self-auto"
        >
          New Thread
        </button>
      </div>

      {/* Filter Toolbar */}
      <div className="mt-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-6 border-b border-[#E2E8EE]">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0">
          {(['All', ...FORUM_CATEGORIES] as const).map((cat) => {
            const active = category === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#132028] text-white'
                    : 'bg-white text-[#526370] border border-[#E2E8EE] hover:text-[#132028] hover:border-[#CBD6DF]'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="relative flex-1 sm:w-64">
            <Search className="w-4 h-4 text-[#6B7D8B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search discussions..."
              aria-label="Search forum threads"
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-[#D4DFE7] rounded-lg text-[#132028] placeholder:text-[#7E8F9C] focus:outline-none focus:border-[#2A9294]"
            />
          </div>
          <select
            aria-label="Sort threads"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as ForumSort)}
            className="px-3 py-2 text-sm bg-white border border-[#D4DFE7] rounded-lg text-[#132028] focus:outline-none focus:border-[#2A9294] cursor-pointer"
          >
            <option value="newest">Latest Activity</option>
            <option value="upvotes">Most Upvoted</option>
            <option value="replies">Most Replies</option>
          </select>
        </div>
      </div>

      {/* Threads List */}
      {loading ? (
        <div className="mt-6 bg-white border border-[#E2E8EE] rounded-xl divide-y divide-[#EFF3F6]">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="p-5 animate-pulse space-y-2.5">
              <div className="h-3 w-48 bg-[#E9EFF4] rounded" />
              <div className="h-5 w-2/3 bg-[#E2E8EE] rounded" />
              <div className="h-4 w-full bg-[#EEF3F6] rounded" />
            </div>
          ))}
        </div>
      ) : filteredThreads.length === 0 ? (
        <div className="mt-8 bg-white border border-[#E2E8EE] rounded-xl p-12 text-center space-y-3">
          <h3 className="font-display text-lg font-semibold text-[#132028]">
            No discussions match your filter
          </h3>
          <p className="text-sm text-[#526370] max-w-md mx-auto">
            Try resetting your search or start a fresh thread to ask the community.
          </p>
          <div className="pt-2 flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setCategory('All');
              }}
              className="px-4 py-2 text-sm font-medium text-[#132028] bg-[#F1F5F8] hover:bg-[#E5ECF1] rounded-lg cursor-pointer"
            >
              Reset Filters
            </button>
            <button
              type="button"
              onClick={onGoNewThread}
              className="px-4 py-2 text-sm font-medium text-white bg-[#2A9294] hover:bg-[#22797B] rounded-lg cursor-pointer"
            >
              Start Thread
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-6 bg-white border border-[#E2E8EE] rounded-xl divide-y divide-[#EFF3F6]">
          {filteredThreads.map((thread) => {
            const isUpvoted = upvotedIds.has(thread.id);
            const isBookmarked = bookmarkedIds.has(thread.id);
            return (
              <div
                key={thread.id}
                className="p-5 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[#F8FAFB]/60 transition-colors"
              >
                <div className="space-y-1.5 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#526370]">
                    <span className="font-medium text-[#2A9294]">
                      {thread.category}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{thread.authorName}</span>
                    <span aria-hidden="true">·</span>
                    <span>{formatRelativeDate(thread.createdAt)}</span>
                    {thread.status === 'resolved' && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1 font-medium text-[#1E825A]">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Resolved</span>
                        </span>
                      </>
                    )}
                    {thread.status === 'locked' && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1 font-medium text-[#526370]">
                          <Lock className="w-3.5 h-3.5" />
                          <span>Locked</span>
                        </span>
                      </>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => onSelectThread(thread)}
                    className="block text-left group cursor-pointer focus-visible:outline-2 focus-visible:outline-[#2A9294] rounded"
                  >
                    <h3 className="font-display text-lg font-semibold text-[#132028] group-hover:text-[#2A9294] transition-colors">
                      {thread.title}
                    </h3>
                  </button>

                  <p className="text-sm text-[#526370] line-clamp-2">
                    {thread.body}
                  </p>

                  {thread.linkedItemId && thread.linkedItemTitle && (
                    <button
                      type="button"
                      onClick={() => onOpenLinkedItem(thread.linkedItemId)}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-[#364754] hover:text-[#2A9294] pt-1 cursor-pointer"
                    >
                      <Package className="w-3.5 h-3.5 text-[#2A9294]" />
                      <span>Related package: {thread.linkedItemTitle}</span>
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  <button
                    type="button"
                    disabled={Boolean(thread.isStarterPreview)}
                    onClick={() => onToggleUpvote(thread)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors tabular-nums cursor-pointer disabled:opacity-50 ${
                      isUpvoted
                        ? 'bg-[#2A9294]/10 border-[#2A9294]/40 text-[#1F7072]'
                        : 'bg-white border-[#D4DFE7] text-[#526370] hover:text-[#132028]'
                    }`}
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                    <span className="font-mono">{thread.upvoteCount}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onSelectThread(thread)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#526370] bg-white border border-[#D4DFE7] hover:text-[#132028] rounded-lg transition-colors tabular-nums cursor-pointer"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span className="font-mono">{thread.replyCount}</span>
                  </button>

                  <button
                    type="button"
                    disabled={Boolean(thread.isStarterPreview)}
                    onClick={() => onToggleBookmark(thread)}
                    aria-label={isBookmarked ? 'Remove bookmark' : 'Save thread'}
                    className={`p-2 rounded-lg border transition-colors cursor-pointer disabled:opacity-50 ${
                      isBookmarked
                        ? 'bg-[#FBF6E8] border-[#EAD9A8] text-[#8E6514]'
                        : 'bg-white border-[#D4DFE7] text-[#526370] hover:text-[#132028]'
                    }`}
                  >
                    <Bookmark
                      className="w-3.5 h-3.5"
                      fill={isBookmarked ? 'currentColor' : 'none'}
                    />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
