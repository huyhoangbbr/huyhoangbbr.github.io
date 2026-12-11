import { ArrowRight } from 'lucide-react';
import { AppView } from './Navbar';

interface HeroSectionProps {
  totalItems: number;
  totalDownloads: number;
  totalThreads: number;
  totalContributors: number;
  onNavigate: (view: AppView) => void;
  onScrollToCatalog: () => void;
}

export function HeroSection({
  totalItems,
  totalDownloads,
  totalThreads,
  totalContributors,
  onNavigate,
  onScrollToCatalog,
}: HeroSectionProps) {
  return (
    <section className="border-b border-[#E2E8EE] bg-white">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 pt-10 pb-8 lg:pt-12 lg:pb-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
          {/* Left column: Focal message + CTA */}
          <div className="lg:col-span-7 flex flex-col justify-center space-y-5">
            <p className="text-xs font-medium tracking-wide text-[#2A9294]">
              huything.com · Community Directory &amp; Forum
            </p>
            <h1 className="font-display text-[clamp(2.15rem,3.6vw,3.25rem)] font-bold leading-[1.08] tracking-tight text-[#132028] text-balance max-w-2xl">
              Verified downloads and candid builder discussions in one place.
            </h1>
            <p className="text-[15px] sm:text-base text-[#526370] leading-relaxed max-w-xl">
              Grab ready-to-use utilities, UI tokens, templates, and scripts with transparent SHA-256 checksums, or open a thread to troubleshoot and share improvements.
            </p>
            <div className="pt-1 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={onScrollToCatalog}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#2A9294] hover:bg-[#22797B] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2A9294]"
              >
                <span>Browse Downloads</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('forum')}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium text-[#132028] hover:text-[#2A9294] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2A9294] rounded-lg"
              >
                <span>Open Community Forum</span>
              </button>
            </div>
          </div>

          {/* Right column: Brand Emblem Frame */}
          <div className="lg:col-span-5 flex">
            <div className="w-full bg-[#F8FAFB] border border-[#E2E8EE] rounded-2xl p-6 sm:p-8 flex flex-col items-center justify-center text-center">
              <img
                src="/assets/aistudio/image_3e44916f.png"
                alt="huythings mascot emblem"
                referrerPolicy="no-referrer"
                className="w-40 h-40 sm:w-44 sm:h-44 object-contain"
              />
              <p className="mt-4 text-sm font-medium text-[#132028]">
                Community-tested packages &amp; threads
              </p>
              <p className="mt-1 text-xs text-[#526370] max-w-xs">
                Direct browser file packaging, checksum inspection, and open discussion linked to every release.
              </p>
            </div>
          </div>
        </div>

        {/* Full-width 4-column tabular proof strip */}
        <div className="mt-8 pt-6 border-t border-[#E2E8EE] grid grid-cols-2 lg:grid-cols-4 gap-6">
          <div>
            <p className="text-xs text-[#526370]">Catalog Packages</p>
            <p className="mt-1 font-mono text-2xl font-semibold text-[#132028] tabular-nums">
              {totalItems}
            </p>
          </div>
          <div className="lg:border-l lg:border-[#E2E8EE] lg:pl-6">
            <p className="text-xs text-[#526370]">Recorded Downloads</p>
            <p className="mt-1 font-mono text-2xl font-semibold text-[#132028] tabular-nums">
              {totalDownloads}
            </p>
          </div>
          <div className="lg:border-l lg:border-[#E2E8EE] lg:pl-6">
            <p className="text-xs text-[#526370]">Forum Discussions</p>
            <p className="mt-1 font-mono text-2xl font-semibold text-[#132028] tabular-nums">
              {totalThreads}
            </p>
          </div>
          <div className="lg:border-l lg:border-[#E2E8EE] lg:pl-6">
            <p className="text-xs text-[#526370]">Active Makers</p>
            <p className="mt-1 font-mono text-2xl font-semibold text-[#132028] tabular-nums">
              {totalContributors}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
