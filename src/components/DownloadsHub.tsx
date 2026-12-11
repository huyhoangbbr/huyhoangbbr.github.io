import {
  ArrowUp,
  Bookmark,
  Download,
  MessageSquare,
  Search,
  Sparkles,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { DownloadItem, ITEM_CATEGORIES, ItemCategory } from '../types';
import { ItemCoverArt } from './ItemCoverArt';

interface DownloadsHubProps {
  items: DownloadItem[];
  loading: boolean;
  recentlyPublishedId?: string | null;
  bookmarkedIds: Set<string>;
  upvotedIds: Set<string>;
  canSeedStarter: boolean;
  seeding: boolean;
  onSeedStarter: () => Promise<void>;
  onSelectItem: (item: DownloadItem) => void;
  onDownloadItem: (item: DownloadItem) => Promise<void>;
  onToggleUpvote: (item: DownloadItem) => Promise<void>;
  onToggleBookmark: (item: DownloadItem) => Promise<void>;
  onGoPublish: () => void;
}

type SortOption = 'newest' | 'downloads' | 'upvotes';

export function DownloadsHub({
  items,
  loading,
  recentlyPublishedId = null,
  bookmarkedIds,
  upvotedIds,
  canSeedStarter,
  seeding,
  onSeedStarter,
  onSelectItem,
  onDownloadItem,
  onToggleUpvote,
  onToggleBookmark,
  onGoPublish,
}: DownloadsHubProps) {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'All' | ItemCategory>('All');
  const [sortBy, setSortBy] = useState<SortOption>('newest');

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = items.filter((item) => {
      const matchesCat =
        selectedCategory === 'All' || item.category === selectedCategory;
      if (!matchesCat) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q) ||
        item.fileName.toLowerCase().includes(q) ||
        item.authorName.toLowerCase().includes(q)
      );
    });

    if (sortBy === 'downloads') {
      return [...list].sort((a, b) => b.downloadCount - a.downloadCount);
    }
    if (sortBy === 'upvotes') {
      return [...list].sort((a, b) => b.upvoteCount - a.upvoteCount);
    }
    return list;
  }, [items, search, selectedCategory, sortBy]);

  return (
    <section id="downloads-catalog" className="max-w-[1200px] mx-auto px-4 sm:px-6 py-10">
      {/* Section Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#132028]">
            Downloads Directory
          </h2>
          <p className="mt-1 text-sm text-[#526370]">
            Inspect contents, verify checksums, and download packages straight to your machine.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {canSeedStarter && (
            <button
              type="button"
              disabled={seeding}
              onClick={onSeedStarter}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-[#132028] bg-white border border-[#D4DFE7] hover:bg-[#F1F5F8] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#D49B27]" />
              <span>{seeding ? 'Importing...' : 'Import Starter Pack'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onGoPublish}
            className="px-4 py-2 text-sm font-medium text-white bg-[#132028] hover:bg-[#1F3340] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Publish Item
          </button>
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="mt-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-6 border-b border-[#E2E8EE]">
        {/* Category Segmented Controls */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0">
          {(['All', ...ITEM_CATEGORIES] as const).map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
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

        {/* Search + Sort */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="relative flex-1 sm:w-64">
            <Search className="w-4 h-4 text-[#6B7D8B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search items or filenames..."
              aria-label="Search downloadable items"
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-[#D4DFE7] rounded-lg text-[#132028] placeholder:text-[#7E8F9C] focus:outline-none focus:border-[#2A9294]"
            />
          </div>
          <select
            aria-label="Sort downloads"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortOption)}
            className="px-3 py-2 text-sm bg-white border border-[#D4DFE7] rounded-lg text-[#132028] focus:outline-none focus:border-[#2A9294] cursor-pointer"
          >
            <option value="newest">Newest First</option>
            <option value="downloads">Most Downloaded</option>
            <option value="upvotes">Top Upvoted</option>
          </select>
        </div>
      </div>

      {/* Catalog Grid */}
      {loading ? (
        <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div
              key={n}
              className="bg-white border border-[#E2E8EE] rounded-xl overflow-hidden animate-pulse"
            >
              <div className="w-full aspect-[16/10] bg-[#EEF3F6]" />
              <div className="p-5 space-y-3">
                <div className="h-3 w-32 bg-[#E9EFF4] rounded" />
                <div className="h-5 w-3/4 bg-[#E2E8EE] rounded" />
                <div className="h-4 w-full bg-[#EEF3F6] rounded" />
                <div className="h-4 w-2/3 bg-[#EEF3F6] rounded" />
              </div>
            </div>
          ))}
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="mt-8 bg-white border border-[#E2E8EE] rounded-xl p-12 text-center space-y-3">
          <h3 className="font-display text-lg font-semibold text-[#132028]">
            No matching downloads found
          </h3>
          <p className="text-sm text-[#526370] max-w-md mx-auto">
            Try clearing your search query or switching categories, or publish a new utility for the community.
          </p>
          <div className="pt-2 flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setSelectedCategory('All');
              }}
              className="px-4 py-2 text-sm font-medium text-[#132028] bg-[#F1F5F8] hover:bg-[#E5ECF1] rounded-lg transition-colors cursor-pointer"
            >
              Reset Filters
            </button>
            <button
              type="button"
              onClick={onGoPublish}
              className="px-4 py-2 text-sm font-medium text-white bg-[#2A9294] hover:bg-[#22797B] rounded-lg transition-colors cursor-pointer"
            >
              Publish New Item
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredItems.map((item) => {
            const isUpvoted = upvotedIds.has(item.id);
            const isBookmarked = bookmarkedIds.has(item.id);
            const isRecent = recentlyPublishedId === item.id;
            return (
              <article
                key={item.id}
                className={`bg-white rounded-xl overflow-hidden flex flex-col transition-all duration-150 hover:-translate-y-0.5 ${
                  isRecent
                    ? 'border-2 border-[#2A9294] shadow-md'
                    : 'border border-[#E2E8EE] hover:border-[#BAC8D4]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectItem(item)}
                  className="text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2A9294]"
                >
                  <ItemCoverArt
                    category={item.category}
                    accentColor={item.accentColor}
                    fileName={item.fileName}
                    version={item.version}
                  />
                </button>

                <div className="p-5 flex-1 flex flex-col">
                  {/* Unboxed quiet metadata with typographic separators */}
                  <div className="flex items-center gap-2 text-xs text-[#526370] truncate">
                    <span>{item.category}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{item.fileSizeLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span>{item.license}</span>
                  </div>

                  <button
                    type="button"
                    onClick={() => onSelectItem(item)}
                    className="mt-2 text-left cursor-pointer group focus-visible:outline-2 focus-visible:outline-[#2A9294] rounded"
                  >
                    <h3 className="font-display text-lg font-semibold text-[#132028] group-hover:text-[#2A9294] transition-colors line-clamp-1">
                      {item.title}
                    </h3>
                  </button>

                  <p className="mt-1.5 text-sm text-[#526370] leading-relaxed line-clamp-2 flex-1">
                    {item.summary}
                  </p>

                  <div className="mt-4 pt-3.5 border-t border-[#EFF3F6] flex items-center justify-between gap-2">
                    <div className="flex items-center gap-3 text-xs text-[#526370]">
                      <button
                        type="button"
                        onClick={() => onToggleUpvote(item)}
                        disabled={Boolean(item.isStarterPreview)}
                        title={
                          item.isStarterPreview
                            ? 'Import starter pack to vote'
                            : 'Upvote item'
                        }
                        className={`inline-flex items-center gap-1 px-2 py-1 rounded-md transition-colors tabular-nums cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                          isUpvoted
                            ? 'bg-[#2A9294]/10 text-[#1F7072] font-medium'
                            : 'hover:bg-[#F1F5F8] text-[#526370]'
                        }`}
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                        <span className="font-mono">{item.upvoteCount}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onSelectItem(item)}
                        title="View comments"
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-md hover:bg-[#F1F5F8] transition-colors tabular-nums cursor-pointer"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span className="font-mono">{item.commentCount}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onToggleBookmark(item)}
                        disabled={Boolean(item.isStarterPreview)}
                        title={isBookmarked ? 'Remove bookmark' : 'Save item'}
                        aria-label={isBookmarked ? 'Remove bookmark' : 'Save item'}
                        className={`p-1.5 rounded-md transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                          isBookmarked
                            ? 'text-[#D49B27] bg-[#FBF6E8]'
                            : 'text-[#526370] hover:bg-[#F1F5F8]'
                        }`}
                      >
                        <Bookmark
                          className="w-3.5 h-3.5"
                          fill={isBookmarked ? 'currentColor' : 'none'}
                        />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => onDownloadItem(item)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#2A9294] hover:bg-[#22797B] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download</span>
                      <span className="font-mono tabular-nums opacity-85">
                        ({item.downloadCount})
                      </span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
