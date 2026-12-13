import { MAJOR_ARCANA } from './deckMajor';
import { CUPS_ARCANA } from './deckCups';
import { WANDS_ARCANA } from './deckWands';
import { SWORDS_ARCANA } from './deckSwords';
import { PENTACLES_ARCANA } from './deckPentacles';
import type { TarotCard, TarotSuit } from './types';

export const TAROT_DECK: TarotCard[] = [
  ...MAJOR_ARCANA,
  ...CUPS_ARCANA,
  ...WANDS_ARCANA,
  ...SWORDS_ARCANA,
  ...PENTACLES_ARCANA,
];

export const TAROT_DECK_MAP: Record<string, TarotCard> = Object.fromEntries(
  TAROT_DECK.map((card) => [card.id, card])
);

export const SUIT_LABELS_VI: Record<TarotSuit, string> = {
  major: 'Bộ Ẩn Chính (Major Arcana)',
  cups: 'Bộ Cốc (Cups)',
  wands: 'Bộ Gậy (Wands)',
  swords: 'Bộ Kiếm (Swords)',
  pentacles: 'Bộ Tiền (Pentacles)',
};

export const TAROT_SLUG_TO_CARD_MAP: Record<string, TarotCard> = Object.fromEntries(
  TAROT_DECK.map((card) => [
    card.nameEn
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, ''),
    card,
  ])
);

export function resolveCardByIdOrSlug(cardIdOrSlug: string): TarotCard | undefined {
  if (!cardIdOrSlug) return undefined;
  const direct = TAROT_DECK_MAP[cardIdOrSlug];
  if (direct) return direct;
  const slug = cardIdOrSlug
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return TAROT_SLUG_TO_CARD_MAP[slug];
}

export function getCardById(cardId: string): TarotCard | undefined {
  return resolveCardByIdOrSlug(cardId);
}

export function getCardsBySuit(suit: TarotSuit | 'all'): TarotCard[] {
  if (suit === 'all') return TAROT_DECK;
  return TAROT_DECK.filter((card) => card.suit === suit);
}
