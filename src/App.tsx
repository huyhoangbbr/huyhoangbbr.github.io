import { useCallback, useEffect, useMemo, useState } from 'react';
import { DownloadsHub } from './components/DownloadsHub';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ForumHub } from './components/ForumHub';
import { HeroSection } from './components/HeroSection';
import { ItemDetailModal } from './components/ItemDetailModal';
import { AppView, Navbar } from './components/Navbar';
import { PublishView } from './components/PublishView';
import { SavedHub } from './components/SavedHub';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { triggerRealDownload } from './lib/downloadHelper';
import {
  checkItemUpvoted,
  checkStarterSeeded,
  checkThreadUpvoted,
  deleteDownloadItem,
  deleteForumThread,
  fetchItemFile,
  fetchPublicItems,
  fetchPublicThreads,
  fetchUserBookmarks,
  recordItemDownload,
  seedStarterCatalog,
  toggleBookmark,
  toggleItemUpvote,
  toggleThreadUpvote,
  updateThreadStatus,
} from './lib/firestoreService';
import { STARTER_ITEMS, STARTER_THREADS } from './lib/starterData';
import {
  DownloadItem,
  ForumThread,
  ThreadStatus,
  UserBookmark,
} from './types';

function HuythingShell() {
  const { user, profile, authReady, authError, clearAuthError, signInWithGoogle } =
    useAuth();

  const [activeView, setActiveView] = useState<AppView>('downloads');
  const [publishDefaultMode, setPublishDefaultMode] = useState<'item' | 'thread'>('item');

  const [dbItems, setDbItems] = useState<DownloadItem[]>([]);
  const [dbThreads, setDbThreads] = useState<ForumThread[]>([]);
  const [starterSeeded, setStarterSeeded] = useState(false);
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [seedingStarter, setSeedingStarter] = useState(false);

  const [bookmarks, setBookmarks] = useState<UserBookmark[]>([]);
  const [upvotedItemIds, setUpvotedItemIds] = useState<Set<string>>(new Set());
  const [upvotedThreadIds, setUpvotedThreadIds] = useState<Set<string>>(new Set());

  const [selectedItem, setSelectedItem] = useState<DownloadItem | null>(null);
  const [selectedThread, setSelectedThread] = useState<ForumThread | null>(null);
  const [recentlyPublishedId, setRecentlyPublishedId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const showNotice = useCallback((msg: string) => {
    setNotice(msg);
    setTimeout(() => {
      setNotice((curr) => (curr === msg ? null : curr));
    }, 3600);
  }, []);

  const loadCatalog = useCallback(async () => {
    setLoadingCatalog(true);
    setCatalogError(null);
    try {
      const [fetchedItems, fetchedThreads, isSeeded] = await Promise.all([
        fetchPublicItems(),
        fetchPublicThreads(),
        checkStarterSeeded(),
      ]);
      setDbItems(fetchedItems);
      setDbThreads(fetchedThreads);
      setStarterSeeded(isSeeded);
    } catch (err) {
      console.error('Failed to load catalog:', err);
      setCatalogError('Unable to load public downloads right now. Please refresh to retry.');
    } finally {
      setLoadingCatalog(false);
    }
  }, []);

  useEffect(() => {
    loadCatalog();
  }, [loadCatalog]);

  useEffect(() => {
    if (!authReady || !user) {
      setBookmarks([]);
      setUpvotedItemIds(new Set());
      setUpvotedThreadIds(new Set());
      return;
    }
    fetchUserBookmarks(user.uid)
      .then(setBookmarks)
      .catch((err) => console.error('Failed to load bookmarks:', err));
  }, [authReady, user]);

  // Display live Firestore items, falling back to starter preview only before first seed
  const displayItems = useMemo(() => {
    if (dbItems.length > 0 || starterSeeded) return dbItems;
    return STARTER_ITEMS;
  }, [dbItems, starterSeeded]);

  const displayThreads = useMemo(() => {
    if (dbThreads.length > 0 || starterSeeded) return dbThreads;
    return STARTER_THREADS;
  }, [dbThreads, starterSeeded]);

  const bookmarkedItemIds = useMemo(() => {
    return new Set(
      bookmarks.filter((b) => b.targetType === 'item').map((b) => b.targetId)
    );
  }, [bookmarks]);

  const bookmarkedThreadIds = useMemo(() => {
    return new Set(
      bookmarks.filter((b) => b.targetType === 'thread').map((b) => b.targetId)
    );
  }, [bookmarks]);

  // Hero aggregate proof metrics
  const totalDownloads = useMemo(
    () => displayItems.reduce((sum, item) => sum + item.downloadCount, 0),
    [displayItems]
  );

  const totalContributors = useMemo(() => {
    const authors = new Set<string>();
    displayItems.forEach((i) => authors.add(i.authorName));
    displayThreads.forEach((t) => authors.add(t.authorName));
    return Math.max(authors.size, 1);
  }, [displayItems, displayThreads]);

  const handleSeedStarter = async () => {
    if (!user || !user.emailVerified) {
      await signInWithGoogle();
      return;
    }
    setSeedingStarter(true);
    try {
      const didSeed = await seedStarterCatalog(
        user.uid,
        profile?.displayName || user.displayName || 'Huy Studio'
      );
      if (didSeed) {
        await loadCatalog();
        showNotice('Starter downloads and forum threads imported.');
      } else {
        setStarterSeeded(true);
      }
    } catch (err) {
      console.error('Starter seed error:', err);
      showNotice('Could not import starter pack.');
    } finally {
      setSeedingStarter(false);
    }
  };

  const handleSelectItem = async (item: DownloadItem) => {
    setSelectedItem(item);
    if (user && !item.isStarterPreview) {
      try {
        const upvoted = await checkItemUpvoted(item.id, user.uid);
        setUpvotedItemIds((prev) => {
          const next = new Set(prev);
          if (upvoted) next.add(item.id);
          else next.delete(item.id);
          return next;
        });
      } catch {
        // Ignore non-blocking upvote status check error
      }
    }
  };

  const handleSelectThread = async (thread: ForumThread | null) => {
    setSelectedThread(thread);
    if (thread && user && !thread.isStarterPreview) {
      try {
        const upvoted = await checkThreadUpvoted(thread.id, user.uid);
        setUpvotedThreadIds((prev) => {
          const next = new Set(prev);
          if (upvoted) next.add(thread.id);
          else next.delete(thread.id);
          return next;
        });
      } catch {
        // Ignore non-blocking upvote status check error
      }
    }
  };

  const handleDownloadItem = async (item: DownloadItem) => {
    let uploadedRecord = null;
    if (!item.isStarterPreview && !item.externalUrl) {
      uploadedRecord = await fetchItemFile(item.id);
    }
    triggerRealDownload(item, uploadedRecord);
    showNotice(`Downloading ${item.fileName}`);

    if (!item.isStarterPreview && user && user.emailVerified) {
      try {
        await recordItemDownload(item.id);
        setDbItems((prev) =>
          prev.map((i) =>
            i.id === item.id ? { ...i, downloadCount: i.downloadCount + 1 } : i
          )
        );
        setSelectedItem((curr) =>
          curr && curr.id === item.id
            ? { ...curr, downloadCount: curr.downloadCount + 1 }
            : curr
        );
      } catch (err) {
        console.error('Failed to increment download count:', err);
      }
    }
  };

  const handleToggleItemUpvote = async (item: DownloadItem) => {
    if (item.isStarterPreview) return;
    if (!user) {
      showNotice('Sign in with Google to upvote items.');
      await signInWithGoogle();
      return;
    }
    try {
      const nowUpvoted = await toggleItemUpvote(item.id, user.uid);
      setUpvotedItemIds((prev) => {
        const next = new Set(prev);
        if (nowUpvoted) next.add(item.id);
        else next.delete(item.id);
        return next;
      });
      const delta = nowUpvoted ? 1 : -1;
      setDbItems((prev) =>
        prev.map((i) =>
          i.id === item.id
            ? { ...i, upvoteCount: Math.max(0, i.upvoteCount + delta) }
            : i
        )
      );
      setSelectedItem((curr) =>
        curr && curr.id === item.id
          ? { ...curr, upvoteCount: Math.max(0, curr.upvoteCount + delta) }
          : curr
      );
    } catch (err) {
      console.error('Item upvote failed:', err);
      showNotice('Could not update upvote.');
    }
  };

  const handleToggleThreadUpvote = async (thread: ForumThread) => {
    if (thread.isStarterPreview) return;
    if (!user) {
      showNotice('Sign in with Google to upvote threads.');
      await signInWithGoogle();
      return;
    }
    try {
      const nowUpvoted = await toggleThreadUpvote(thread.id, user.uid);
      setUpvotedThreadIds((prev) => {
        const next = new Set(prev);
        if (nowUpvoted) next.add(thread.id);
        else next.delete(thread.id);
        return next;
      });
      const delta = nowUpvoted ? 1 : -1;
      setDbThreads((prev) =>
        prev.map((t) =>
          t.id === thread.id
            ? { ...t, upvoteCount: Math.max(0, t.upvoteCount + delta) }
            : t
        )
      );
      setSelectedThread((curr) =>
        curr && curr.id === thread.id
          ? { ...curr, upvoteCount: Math.max(0, curr.upvoteCount + delta) }
          : curr
      );
    } catch (err) {
      console.error('Thread upvote failed:', err);
      showNotice('Could not update upvote.');
    }
  };

  const handleToggleBookmark = async (
    targetType: 'item' | 'thread',
    targetId: string,
    targetTitle: string
  ) => {
    if (!user) {
      showNotice('Sign in with Google to save bookmarks.');
      await signInWithGoogle();
      return;
    }
    try {
      const saved = await toggleBookmark(
        user.uid,
        targetType,
        targetId,
        targetTitle
      );
      if (saved) {
        const bmId = `${targetType}_${targetId}`.slice(0, 128);
        setBookmarks((prev) => [
          {
            id: bmId,
            uid: user.uid,
            targetType,
            targetId,
            targetTitle,
            createdAt: new Date(),
          },
          ...prev.filter((b) => b.id !== bmId),
        ]);
        showNotice('Saved to your bookmarks.');
      } else {
        const bmId = `${targetType}_${targetId}`.slice(0, 128);
        setBookmarks((prev) => prev.filter((b) => b.id !== bmId));
        showNotice('Removed from bookmarks.');
      }
    } catch (err) {
      console.error('Bookmark error:', err);
    }
  };

  const handleDeleteItem = async (item: DownloadItem) => {
    if (item.isStarterPreview) return;
    try {
      const idToken = user ? await user.getIdToken() : undefined;
      await deleteDownloadItem(item.id, item.externalUrl, idToken);
      setDbItems((prev) => prev.filter((i) => i.id !== item.id));
      if (selectedItem?.id === item.id) setSelectedItem(null);
      showNotice(`Deleted ${item.title}.`);
    } catch (err) {
      console.error('Delete item failed:', err);
      showNotice('Unable to delete item.');
    }
  };

  const handleDeleteThread = async (thread: ForumThread) => {
    if (thread.isStarterPreview) return;
    try {
      await deleteForumThread(thread.id);
      setDbThreads((prev) => prev.filter((t) => t.id !== thread.id));
      if (selectedThread?.id === thread.id) setSelectedThread(null);
      showNotice('Thread deleted.');
    } catch (err) {
      console.error('Delete thread failed:', err);
      showNotice('Unable to delete thread.');
    }
  };

  const handleUpdateThreadStatus = async (
    thread: ForumThread,
    status: ThreadStatus
  ) => {
    if (thread.isStarterPreview) return;
    try {
      await updateThreadStatus(thread.id, status);
      setDbThreads((prev) =>
        prev.map((t) => (t.id === thread.id ? { ...t, status } : t))
      );
      setSelectedThread((curr) =>
        curr && curr.id === thread.id ? { ...curr, status } : curr
      );
      showNotice(`Thread marked as ${status}.`);
    } catch (err) {
      console.error('Update status failed:', err);
      showNotice('Unable to update thread status.');
    }
  };

  const handleOpenLinkedItem = (itemId: string) => {
    const found = displayItems.find((i) => i.id === itemId);
    if (found) {
      handleSelectItem(found);
    } else {
      showNotice('Linked item is no longer in the catalog.');
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFB] text-[#132028]">
      <Navbar
        activeView={activeView}
        onNavigate={(view) => {
          setActiveView(view);
          if (view !== 'forum') setSelectedThread(null);
        }}
      />

      {authError && (
        <div className="bg-[#FEF3F2] border-b border-[#FECDCA] px-4 py-2.5">
          <div className="max-w-[1200px] mx-auto flex items-center justify-between gap-4 text-xs text-[#B42318]">
            <span>{authError}</span>
            <button
              type="button"
              onClick={clearAuthError}
              className="font-semibold underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      <main className="flex-1">
        {activeView === 'downloads' && (
          <>
            <HeroSection
              totalItems={displayItems.length}
              totalDownloads={totalDownloads}
              totalThreads={displayThreads.length}
              totalContributors={totalContributors}
              onNavigate={(view) => setActiveView(view)}
              onScrollToCatalog={() => {
                document
                  .getElementById('downloads-catalog')
                  ?.scrollIntoView({ behavior: 'smooth' });
              }}
            />
            {catalogError && (
              <div className="max-w-[1200px] mx-auto px-4 sm:px-6 pt-6">
                <div className="p-4 text-sm text-[#B42318] bg-[#FEF3F2] border border-[#FECDCA] rounded-xl flex items-center justify-between gap-4">
                  <span>{catalogError}</span>
                  <button
                    type="button"
                    onClick={loadCatalog}
                    className="font-semibold underline cursor-pointer shrink-0"
                  >
                    Retry
                  </button>
                </div>
              </div>
            )}
            <DownloadsHub
              items={displayItems}
              loading={loadingCatalog}
              recentlyPublishedId={recentlyPublishedId}
              bookmarkedIds={bookmarkedItemIds}
              upvotedIds={upvotedItemIds}
              canSeedStarter={Boolean(user && !starterSeeded && dbItems.length === 0)}
              seeding={seedingStarter}
              onSeedStarter={handleSeedStarter}
              onSelectItem={handleSelectItem}
              onDownloadItem={handleDownloadItem}
              onToggleUpvote={handleToggleItemUpvote}
              onToggleBookmark={(item) =>
                handleToggleBookmark('item', item.id, item.title)
              }
              onGoPublish={() => {
                setPublishDefaultMode('item');
                setActiveView('publish');
              }}
            />
          </>
        )}

        {activeView === 'forum' && (
          <ForumHub
            threads={displayThreads}
            loading={loadingCatalog}
            selectedThread={selectedThread}
            bookmarkedIds={bookmarkedThreadIds}
            upvotedIds={upvotedThreadIds}
            onSelectThread={handleSelectThread}
            onToggleUpvote={handleToggleThreadUpvote}
            onToggleBookmark={(thread) =>
              handleToggleBookmark('thread', thread.id, thread.title)
            }
            onUpdateStatus={handleUpdateThreadStatus}
            onDeleteThread={handleDeleteThread}
            onReplyAdded={(threadId) => {
              setDbThreads((prev) =>
                prev.map((t) =>
                  t.id === threadId
                    ? { ...t, replyCount: t.replyCount + 1 }
                    : t
                )
              );
              setSelectedThread((curr) =>
                curr && curr.id === threadId
                  ? { ...curr, replyCount: curr.replyCount + 1 }
                  : curr
              );
            }}
            onOpenLinkedItem={handleOpenLinkedItem}
            onGoNewThread={() => {
              setPublishDefaultMode('thread');
              setActiveView('publish');
            }}
          />
        )}

        {activeView === 'publish' && (
          <PublishView
            existingItems={displayItems}
            defaultMode={publishDefaultMode}
            onItemCreated={(item) => {
              setDbItems((prev) => [item, ...prev.filter((i) => i.id !== item.id)]);
              setSelectedItem(null);
              setRecentlyPublishedId(item.id);
              setActiveView('downloads');
              showNotice(`Published "${item.title}" to Public Downloads.`);
              setTimeout(() => {
                document
                  .getElementById('downloads-catalog')
                  ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }, 80);
              setTimeout(() => {
                setRecentlyPublishedId((curr) => (curr === item.id ? null : curr));
              }, 6000);
            }}
            onThreadCreated={(thread) => {
              setDbThreads((prev) => [thread, ...prev]);
              setActiveView('forum');
              setSelectedThread(thread);
              showNotice('Forum thread published.');
            }}
          />
        )}

        {activeView === 'saved' && (
          <SavedHub
            items={displayItems}
            threads={displayThreads}
            bookmarks={bookmarks}
            onOpenItem={handleSelectItem}
            onOpenThread={(thread) => {
              setActiveView('forum');
              handleSelectThread(thread);
            }}
            onRemoveBookmark={handleToggleBookmark}
            onDeleteItem={handleDeleteItem}
            onDeleteThread={handleDeleteThread}
          />
        )}
      </main>

      <footer className="border-t border-[#E2E8EE] bg-white mt-12">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#526370]">
          <div className="flex items-center gap-2.5">
            <span className="font-display font-semibold text-[#132028]">
              huything.com
            </span>
            <span aria-hidden="true">·</span>
            <span>Downloads &amp; Community Forum</span>
          </div>
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => setActiveView('downloads')}
              className="hover:text-[#132028] transition-colors cursor-pointer"
            >
              Downloads
            </button>
            <button
              type="button"
              onClick={() => {
                setSelectedThread(null);
                setActiveView('forum');
              }}
              className="hover:text-[#132028] transition-colors cursor-pointer"
            >
              Forum
            </button>
            <button
              type="button"
              onClick={() => {
                setPublishDefaultMode('item');
                setActiveView('publish');
              }}
              className="hover:text-[#132028] transition-colors cursor-pointer"
            >
              Publish
            </button>
          </div>
        </div>
      </footer>

      <ItemDetailModal
        item={selectedItem}
        isUpvoted={selectedItem ? upvotedItemIds.has(selectedItem.id) : false}
        isBookmarked={
          selectedItem ? bookmarkedItemIds.has(selectedItem.id) : false
        }
        onClose={() => setSelectedItem(null)}
        onDownload={handleDownloadItem}
        onToggleUpvote={handleToggleItemUpvote}
        onToggleBookmark={(item) =>
          handleToggleBookmark('item', item.id, item.title)
        }
        onDeleteItem={handleDeleteItem}
        onCommentAdded={(itemId) => {
          setDbItems((prev) =>
            prev.map((i) =>
              i.id === itemId ? { ...i, commentCount: i.commentCount + 1 } : i
            )
          );
          setSelectedItem((curr) =>
            curr && curr.id === itemId
              ? { ...curr, commentCount: curr.commentCount + 1 }
              : curr
          );
        }}
      />

      {notice && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 px-4 py-2.5 bg-[#132028] text-white text-xs font-medium rounded-lg shadow-lg"
        >
          {notice}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <HuythingShell />
      </AuthProvider>
    </ErrorBoundary>
  );
}
