import { Bookmark, MessageSquare, Package, Trash2 } from 'lucide-react';
import { FormEvent, useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import {
  DownloadItem,
  FIELD_LIMITS,
  ForumThread,
  UserBookmark,
} from '../types';

interface SavedHubProps {
  items: DownloadItem[];
  threads: ForumThread[];
  bookmarks: UserBookmark[];
  onOpenItem: (item: DownloadItem) => void;
  onOpenThread: (thread: ForumThread) => void;
  onRemoveBookmark: (
    targetType: 'item' | 'thread',
    targetId: string,
    targetTitle: string
  ) => Promise<void>;
  onDeleteItem: (item: DownloadItem) => Promise<void>;
  onDeleteThread: (thread: ForumThread) => Promise<void>;
}

export function SavedHub({
  items,
  threads,
  bookmarks,
  onOpenItem,
  onOpenThread,
  onRemoveBookmark,
  onDeleteItem,
  onDeleteThread,
}: SavedHubProps) {
  const { user, profile, updateDisplayName, signInWithGoogle } = useAuth();
  const [displayName, setDisplayName] = useState(profile?.displayName || '');
  const [bio, setBio] = useState(profile?.bio || '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  useEffect(() => {
    if (profile) {
      setDisplayName(profile.displayName);
      setBio(profile.bio);
    }
  }, [profile]);

  if (!user) {
    return (
      <section className="max-w-[760px] mx-auto px-4 sm:px-6 py-16">
        <div className="bg-white border border-[#E2E8EE] rounded-2xl p-8 sm:p-10 text-center space-y-4">
          <h2 className="font-display text-2xl font-bold text-[#132028]">
            Saved Items &amp; Member Profile
          </h2>
          <p className="text-sm text-[#526370] max-w-md mx-auto">
            Sign in with Google to access your bookmarked downloads, saved forum threads, and published contributions.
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

  const myItems = items.filter(
    (i) => !i.isStarterPreview && i.authorId === user.uid
  );
  const myThreads = threads.filter(
    (t) => !t.isStarterPreview && t.authorId === user.uid
  );

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setSavedNotice(null);
    try {
      await updateDisplayName(displayName, bio);
      setSavedNotice('Profile updated.');
    } catch (err) {
      setSavedNotice(
        err instanceof Error ? err.message : 'Unable to save profile.'
      );
    } finally {
      setSavingProfile(false);
    }
  };

  return (
    <section className="max-w-[1000px] mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div>
        <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#132028]">
          Saved &amp; Member Hub
        </h2>
        <p className="mt-1 text-sm text-[#526370]">
          Manage your public handle, saved bookmarks, and published contributions.
        </p>
      </div>

      {/* Member Profile Card */}
      <form
        onSubmit={handleSaveProfile}
        className="bg-white border border-[#E2E8EE] rounded-2xl p-6 space-y-4"
      >
        <div className="flex items-center justify-between gap-4">
          <h3 className="font-display text-lg font-semibold text-[#132028]">
            Member Profile
          </h3>
          {savedNotice && (
            <span className="text-xs font-medium text-[#1E825A]">
              {savedNotice}
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#132028] mb-1.5">
              Public Display Name
            </label>
            <input
              type="text"
              required
              minLength={FIELD_LIMITS.displayName.minLength}
              maxLength={FIELD_LIMITS.displayName.maxLength}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full px-3.5 py-2 text-sm bg-[#F8FAFB] border border-[#D4DFE7] rounded-lg text-[#132028] focus:outline-none focus:border-[#2A9294]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#132028] mb-1.5">
              Short Bio
            </label>
            <input
              type="text"
              maxLength={FIELD_LIMITS.bio.maxLength}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="What do you build or share?"
              className="w-full px-3.5 py-2 text-sm bg-[#F8FAFB] border border-[#D4DFE7] rounded-lg text-[#132028] focus:outline-none focus:border-[#2A9294]"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={savingProfile}
            className="px-4 py-2 text-xs font-semibold text-white bg-[#132028] hover:bg-[#1F3340] rounded-lg transition-colors cursor-pointer disabled:opacity-50"
          >
            {savingProfile ? 'Saving...' : 'Save Profile'}
          </button>
        </div>
      </form>

      {/* Bookmarks */}
      <div className="bg-white border border-[#E2E8EE] rounded-2xl p-6 space-y-4">
        <h3 className="font-display text-lg font-semibold text-[#132028]">
          Bookmarked Items &amp; Threads ({bookmarks.length})
        </h3>
        {bookmarks.length === 0 ? (
          <p className="text-sm text-[#526370]">
            Nothing saved yet. Use the bookmark icon on any download or forum thread to keep it handy here.
          </p>
        ) : (
          <ul className="divide-y divide-[#EFF3F6]">
            {bookmarks.map((bm) => {
              const targetItem =
                bm.targetType === 'item'
                  ? items.find((i) => i.id === bm.targetId)
                  : undefined;
              const targetThread =
                bm.targetType === 'thread'
                  ? threads.find((t) => t.id === bm.targetId)
                  : undefined;

              return (
                <li
                  key={bm.id}
                  className="py-3.5 flex items-center justify-between gap-4"
                >
                  <button
                    type="button"
                    onClick={() => {
                      if (targetItem) onOpenItem(targetItem);
                      if (targetThread) onOpenThread(targetThread);
                    }}
                    className="flex items-center gap-3 text-left group cursor-pointer min-w-0"
                  >
                    {bm.targetType === 'item' ? (
                      <Package className="w-4 h-4 text-[#2A9294] shrink-0" />
                    ) : (
                      <MessageSquare className="w-4 h-4 text-[#D49B27] shrink-0" />
                    )}
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#132028] group-hover:text-[#2A9294] truncate">
                        {bm.targetTitle}
                      </p>
                      <p className="text-xs text-[#526370] capitalize">
                        {bm.targetType === 'item' ? 'Download Item' : 'Forum Thread'}
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      onRemoveBookmark(bm.targetType, bm.targetId, bm.targetTitle)
                    }
                    aria-label="Remove bookmark"
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs text-[#526370] hover:text-[#B42318] hover:bg-[#FEF3F2] rounded-lg transition-colors cursor-pointer shrink-0"
                  >
                    <Bookmark className="w-3.5 h-3.5" />
                    <span>Remove</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* My Published Contributions */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white border border-[#E2E8EE] rounded-2xl p-6 space-y-4">
          <h3 className="font-display text-lg font-semibold text-[#132028]">
            My Downloads ({myItems.length})
          </h3>
          {myItems.length === 0 ? (
            <p className="text-sm text-[#526370]">
              You haven&apos;t published any download packages yet.
            </p>
          ) : (
            <ul className="divide-y divide-[#EFF3F6]">
              {myItems.map((item) => (
                <li
                  key={item.id}
                  className="py-3 flex items-center justify-between gap-3"
                >
                  <button
                    type="button"
                    onClick={() => onOpenItem(item)}
                    className="text-left min-w-0 cursor-pointer group"
                  >
                    <p className="text-sm font-medium text-[#132028] group-hover:text-[#2A9294] truncate">
                      {item.title}
                    </p>
                    <p className="text-xs text-[#526370] font-mono tabular-nums">
                      v{item.version} · {item.downloadCount} downloads
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteItem(item)}
                    aria-label={`Delete ${item.title}`}
                    className="p-1.5 text-[#526370] hover:text-[#B42318] rounded-lg cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="bg-white border border-[#E2E8EE] rounded-2xl p-6 space-y-4">
          <h3 className="font-display text-lg font-semibold text-[#132028]">
            My Forum Threads ({myThreads.length})
          </h3>
          {myThreads.length === 0 ? (
            <p className="text-sm text-[#526370]">
              You haven&apos;t started any forum discussions yet.
            </p>
          ) : (
            <ul className="divide-y divide-[#EFF3F6]">
              {myThreads.map((thread) => (
                <li
                  key={thread.id}
                  className="py-3 flex items-center justify-between gap-3"
                >
                  <button
                    type="button"
                    onClick={() => onOpenThread(thread)}
                    className="text-left min-w-0 cursor-pointer group"
                  >
                    <p className="text-sm font-medium text-[#132028] group-hover:text-[#2A9294] truncate">
                      {thread.title}
                    </p>
                    <p className="text-xs text-[#526370] font-mono tabular-nums">
                      {thread.category} · {thread.replyCount} replies
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteThread(thread)}
                    aria-label={`Delete ${thread.title}`}
                    className="p-1.5 text-[#526370] hover:text-[#B42318] rounded-lg cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
