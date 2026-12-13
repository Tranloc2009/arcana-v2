import React from 'react';
import { RotateCcw } from 'lucide-react';

export type AppSection = 'reading' | 'deck' | 'lab' | 'status';

interface HeaderNavProps {
  activeSection: AppSection;
  onSelectSection: (section: AppSection) => void;
  onNewReading: () => void;
}

const NAV_ITEMS: { id: AppSection; label: string }[] = [
  { id: 'reading', label: 'Trải Bài' },
  { id: 'deck', label: 'Bộ Bài 78 Lá' },
  { id: 'lab', label: 'Developer Lab' },
  { id: 'status', label: 'Trạng Thái API' },
];

export function HeaderNav({
  activeSection,
  onSelectSection,
  onNewReading,
}: HeaderNavProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-[#D9BD83]/15 bg-[#0A0712]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3.5 sm:gap-8 sm:px-6">
        {/* Zone 1: Single text element wordmark */}
        <button
          type="button"
          onClick={() => onSelectSection('reading')}
          className="font-serif text-xl font-semibold tracking-[0.14em] text-[#D9BD83] whitespace-nowrap shrink-0 transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#D9BD83]"
        >
          ARCANA MINI
        </button>

        {/* Zone 2: 4 clean single-line text navigation links */}
        <nav
          aria-label="Điều hướng chính"
          className="hidden items-center gap-7 md:flex"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectSection(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`relative py-1 text-sm font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#D9BD83] ${
                  isActive
                    ? 'text-[#F4EFE6]'
                    : 'text-[#F4EFE6]/65 hover:text-[#F4EFE6]'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[15px] h-[1.5px] bg-[#D9BD83]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="shrink-0">
          <button
            type="button"
            onClick={onNewReading}
            className="inline-flex items-center gap-2 rounded-lg border border-[#D9BD83]/50 bg-[#211332] px-4 py-2 text-xs font-medium text-[#F4EFE6] whitespace-nowrap shrink-0 transition-colors hover:border-[#D9BD83] hover:bg-[#7145B5]/35 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D9BD83]"
          >
            <RotateCcw className="h-3.5 w-3.5 text-[#D9BD83]" aria-hidden="true" />
            Trải Bài Mới
          </button>
        </div>
      </div>

      {/* Compact single-row mobile navigation (within 15% sticky height cap) */}
      <nav
        aria-label="Điều hướng di động"
        className="flex items-center justify-between gap-2 overflow-x-auto border-t border-[#D9BD83]/10 px-4 py-2 md:hidden"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectSection(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`px-2 py-1 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                isActive
                  ? 'border-b border-[#D9BD83] text-[#D9BD83]'
                  : 'text-[#F4EFE6]/65'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
