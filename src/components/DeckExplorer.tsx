import React, { useMemo, useState } from 'react';
import { RotateCw, Search, X } from 'lucide-react';
import { getCardsBySuit, SUIT_LABELS_VI } from '../shared/deck';
import type { CardOrientation, TarotCard, TarotSuit } from '../shared/types';
import { TarotCardVisual } from './TarotCardVisual';

const SUIT_TABS: { id: TarotSuit | 'all'; label: string; count: number }[] = [
  { id: 'all', label: 'Tất cả', count: 78 },
  { id: 'major', label: 'Major Arcana', count: 22 },
  { id: 'cups', label: 'Cups', count: 14 },
  { id: 'wands', label: 'Wands', count: 14 },
  { id: 'swords', label: 'Swords', count: 14 },
  { id: 'pentacles', label: 'Pentacles', count: 14 },
];

export function DeckExplorer() {
  const [selectedSuit, setSelectedSuit] = useState<TarotSuit | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [activeCard, setActiveCard] = useState<TarotCard | null>(null);
  const [previewOrientation, setPreviewOrientation] = useState<CardOrientation>('upright');

  const filteredCards = useMemo(() => {
    const base = getCardsBySuit(selectedSuit);
    const q = searchQuery.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (c) =>
        c.nameVi.toLowerCase().includes(q) ||
        c.nameEn.toLowerCase().includes(q) ||
        c.id.toLowerCase().includes(q) ||
        c.keywordsVi.some((k) => k.toLowerCase().includes(q))
    );
  }, [selectedSuit, searchQuery]);

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6 sm:py-12">
      <div className="space-y-2">
        <p className="text-xs tracking-[0.18em] text-[#D9BD83]/85">
          BỘ BÀI CHUẨN RIDER–WAITE–SMITH
        </p>
        <h1 className="font-serif text-3xl font-semibold text-[#F4EFE6] sm:text-4xl">
          Thư viện đầy đủ 78 lá Tarot
        </h1>
        <p className="max-w-2xl text-sm text-[#F4EFE6]/65">
          Gồm 22 lá Major Arcana và 56 lá Minor Arcana (Cups, Wands, Swords, Pentacles) với đầy đủ Card ID, ý nghĩa xuôi/ngược, từ khóa và biểu tượng gốc.
        </p>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="flex flex-col gap-4 border-b border-[#D9BD83]/15 pb-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Lọc theo bộ lá bài">
          {SUIT_TABS.map((tab) => {
            const active = selectedSuit === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedSuit(tab.id)}
                className={`rounded-lg px-3.5 py-2 text-xs font-medium whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-[#211332] text-[#D9BD83] border border-[#D9BD83]/50'
                    : 'text-[#F4EFE6]/65 border border-transparent hover:text-[#F4EFE6]'
                }`}
              >
                {tab.label} ({tab.count})
              </button>
            );
          })}
        </div>

        <div className="relative w-full lg:w-72">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#D9BD83]/60"
            aria-hidden="true"
          />
          <label htmlFor="deck-search" className="sr-only">
            Tìm lá bài theo tên hoặc mã
          </label>
          <input
            id="deck-search"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tìm tên Việt, tên Anh hoặc card ID..."
            className="w-full rounded-xl border border-[#D9BD83]/25 bg-[#150D22] py-2 pl-9 pr-3 text-xs text-[#F4EFE6] placeholder:text-[#F4EFE6]/40 focus:border-[#D9BD83] focus:outline-none"
          />
        </div>
      </div>

      {/* Card Grid */}
      {filteredCards.length === 0 ? (
        <div className="rounded-2xl border border-[#D9BD83]/18 bg-[#150D22]/70 py-14 text-center">
          <p className="text-sm text-[#F4EFE6]/70">
            Không tìm thấy lá bài nào khớp với từ khóa “{searchQuery}”.
          </p>
        </div>
      ) : (
        <div
          data-testid="deck-grid"
          className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6"
        >
          {filteredCards.map((card) => (
            <button
              key={card.id}
              type="button"
              onClick={() => {
                setActiveCard(card);
                setPreviewOrientation('upright');
              }}
              className="group flex flex-col items-center rounded-xl border border-[#D9BD83]/15 bg-[#150D22]/65 p-3 text-center transition-colors hover:border-[#D9BD83]/55 hover:bg-[#211332]/75 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D9BD83]"
            >
              <TarotCardVisual
                card={card}
                orientation="upright"
                flipped={true}
                size="sm"
              />
              <p className="mt-2.5 font-mono text-[10px] text-[#D9BD83]/70">{card.id}</p>
            </button>
          ))}
        </div>
      )}

      {/* Card Detail Modal */}
      {activeCard && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="card-detail-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0A0712]/80 p-4 backdrop-blur-sm"
          onClick={() => setActiveCard(null)}
        >
          <div
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#D9BD83]/35 bg-[#150D22] p-6 shadow-2xl sm:p-8"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-[#D9BD83]/15 pb-4">
              <div>
                <p className="font-mono text-xs text-[#D9BD83]/80">
                  {activeCard.id} · {SUIT_LABELS_VI[activeCard.suit]} · Nguyên tố {activeCard.elementVi}
                </p>
                <h2
                  id="card-detail-title"
                  className="mt-1 font-serif text-3xl font-semibold text-[#F4EFE6]"
                >
                  {activeCard.nameVi}{' '}
                  <span className="text-lg font-normal text-[#D9BD83]/80">
                    ({activeCard.nameEn})
                  </span>
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setActiveCard(null)}
                aria-label="Đóng chi tiết lá bài"
                className="rounded-lg border border-[#D9BD83]/25 p-2 text-[#F4EFE6]/75 hover:border-[#D9BD83] hover:text-[#F4EFE6]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-6 grid gap-6 sm:grid-cols-[200px_1fr]">
              <div className="flex flex-col items-center gap-3">
                <TarotCardVisual
                  card={activeCard}
                  orientation={previewOrientation}
                  flipped={true}
                  size="md"
                />
                <button
                  type="button"
                  onClick={() =>
                    setPreviewOrientation((prev) =>
                      prev === 'upright' ? 'reversed' : 'upright'
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#D9BD83]/35 px-3 py-1.5 text-xs text-[#D9BD83] hover:border-[#D9BD83]"
                >
                  <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
                  Đổi sang chiều {previewOrientation === 'upright' ? 'ngược' : 'xuôi'}
                </button>
              </div>

              <div className="space-y-4 text-sm leading-relaxed">
                <div>
                  <h3 className="text-xs font-semibold tracking-wider text-[#D9BD83]">
                    Ý NGHĨA CHIỀU XUÔI
                  </h3>
                  <p className="mt-1 text-[#F4EFE6]/90">{activeCard.uprightMeaning}</p>
                </div>

                <div>
                  <h3 className="text-xs font-semibold tracking-wider text-[#E3A982]">
                    Ý NGHĨA CHIỀU NGƯỢC
                  </h3>
                  <p className="mt-1 text-[#F4EFE6]/85">{activeCard.reversedMeaning}</p>
                </div>

                <div>
                  <h3 className="text-xs font-semibold tracking-wider text-[#D9BD83]">
                    TỪ KHÓA CHÍNH
                  </h3>
                  <p className="mt-1 text-[#F4EFE6]/80">
                    {activeCard.keywordsVi.join(' · ')}
                  </p>
                </div>

                <div>
                  <h3 className="text-xs font-semibold tracking-wider text-[#D9BD83]">
                    BIỂU TƯỢNG RIDER–WAITE–SMITH
                  </h3>
                  <p className="mt-1 text-[#F4EFE6]/80">
                    {activeCard.symbolsVi.join(' · ')}
                  </p>
                </div>

                <p className="border-t border-[#D9BD83]/15 pt-3 font-serif text-base italic text-[#D9BD83]/90">
                  “{activeCard.archetypeNote}”
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
