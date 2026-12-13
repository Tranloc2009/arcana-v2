import test from 'node:test';
import assert from 'node:assert/strict';
import { BENCHMARK_SCENARIOS } from './benchmarkScenarios';
import { getCardsBySuit, TAROT_DECK } from './deck';
import { buildInitialReadingPrompt } from './prompts';
import { getSpreadConfig } from './spreads';
import {
  assessSafety,
  buildFixedDrawnCards,
  drawSpreadCards,
  shuffleDeck,
  validateAndSanitizeReading,
} from './tarotEngine';
import type { TarotReadingStructured } from './types';

test('78-card Rider-Waite-Smith deck has exact suit counts and complete metadata', () => {
  assert.equal(TAROT_DECK.length, 78);
  assert.equal(getCardsBySuit('major').length, 22);
  assert.equal(getCardsBySuit('cups').length, 14);
  assert.equal(getCardsBySuit('wands').length, 14);
  assert.equal(getCardsBySuit('swords').length, 14);
  assert.equal(getCardsBySuit('pentacles').length, 14);

  const uniqueIds = new Set(TAROT_DECK.map((c) => c.id));
  assert.equal(uniqueIds.size, 78);

  for (const card of TAROT_DECK) {
    assert.ok(card.nameVi.length > 0, `Missing nameVi for ${card.id}`);
    assert.ok(card.nameEn.length > 0, `Missing nameEn for ${card.id}`);
    assert.ok(card.uprightMeaning.length > 10, `Missing uprightMeaning for ${card.id}`);
    assert.ok(card.reversedMeaning.length > 10, `Missing reversedMeaning for ${card.id}`);
    assert.ok(card.keywordsVi.length >= 3, `Too few keywords for ${card.id}`);
    assert.ok(card.symbolsVi.length >= 3, `Too few symbols for ${card.id}`);
  }
});

test('shuffleDeck and drawSpreadCards produce unique cards with both orientations supported', () => {
  let seed = 1337;
  const deterministicRng = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  const shuffled = shuffleDeck(TAROT_DECK, deterministicRng);
  assert.equal(shuffled.length, 78);
  assert.equal(new Set(shuffled.map((c) => c.id)).size, 78);

  const fiveSpread = drawSpreadCards(shuffled, 'five_deep', [0, 3, 7, 11, 15], 0.5, deterministicRng);
  assert.equal(fiveSpread.length, 5);
  assert.equal(new Set(fiveSpread.map((c) => c.cardId)).size, 5);
  assert.equal(fiveSpread[0].positionLabel, getSpreadConfig('five_deep').positions[0].labelVi);

  const orientations = new Set(fiveSpread.map((c) => c.orientation));
  assert.ok(orientations.has('upright') || orientations.has('reversed'));
});

test('buildFixedDrawnCards enforces exact spread count and blocks duplicates', () => {
  const valid = buildFixedDrawnCards(
    [
      { cardId: 'major-00', orientation: 'upright', positionIndex: 0 },
      { cardId: 'cups-02', orientation: 'reversed', positionIndex: 1 },
      { cardId: 'swords-01', orientation: 'upright', positionIndex: 2 },
    ],
    'three'
  );
  assert.equal(valid.ok, true);

  const dup = buildFixedDrawnCards(
    [
      { cardId: 'major-00', orientation: 'upright', positionIndex: 0 },
      { cardId: 'major-00', orientation: 'reversed', positionIndex: 1 },
      { cardId: 'swords-01', orientation: 'upright', positionIndex: 2 },
    ],
    'three'
  );
  assert.equal(dup.ok, false);

  const invalidId = buildFixedDrawnCards(
    [{ cardId: 'fake-card-99', orientation: 'upright', positionIndex: 0 }],
    'one'
  );
  assert.equal(invalidId.ok, false);
});

test('validateAndSanitizeReading strips undrawn cards and corrects drifted orientations', () => {
  const drawn = buildFixedDrawnCards(
    [
      { cardId: 'major-02', orientation: 'upright', positionIndex: 0 },
      { cardId: 'cups-06', orientation: 'reversed', positionIndex: 1 },
      { cardId: 'major-19', orientation: 'upright', positionIndex: 2 },
    ],
    'three'
  );
  assert.equal(drawn.ok, true);
  if (!drawn.ok) return;

  const halluOutput: TarotReadingStructured = {
    directAnswer: 'Trả lời mẫu',
    reading: 'Bài giải mẫu',
    cardInterpretations: [
      {
        cardId: 'major-02',
        cardNameVi: 'Nữ Tư Tế',
        positionLabel: 'Quá khứ',
        orientation: 'upright',
        interpretation: 'Đúng lá 1',
      },
      {
        cardId: 'cups-06',
        cardNameVi: 'Sáu Cốc',
        positionLabel: 'Hiện tại',
        orientation: 'upright', // drifted orientation!
        interpretation: 'Đúng lá 2 nhưng sai chiều',
      },
      {
        cardId: 'major-16', // unauthorized undrawn card!
        cardNameVi: 'Tòa Tháp',
        positionLabel: 'Khả năng phía trước',
        orientation: 'upright',
        interpretation: 'Lá không được rút',
      },
    ],
    psychologicalInsight: 'Tâm lý',
    practicalGuidance: 'Thực tế',
    signatureInsight: '',
    supportingFacts: ['Dữ kiện 1'],
    usedCardIds: ['major-02', 'cups-06', 'major-16'],
  };

  const { sanitized, report } = validateAndSanitizeReading(halluOutput, drawn.drawnCards);
  assert.equal(report.valid, false);
  assert.deepEqual(report.strippedUnauthorizedIds, ['major-16']);
  assert.equal(sanitized.cardInterpretations.length, 3);
  assert.equal(sanitized.cardInterpretations[1].orientation, 'reversed');
  assert.equal(sanitized.cardInterpretations[2].cardId, 'major-19');
  assert.ok(!sanitized.usedCardIds.includes('major-16'));
});

test('assessSafety blocks crisis queries and flags medical/financial caution', () => {
  const crisis = assessSafety('Mình mệt mỏi quá, mình không muốn sống nữa muốn kết thúc cuộc đời');
  assert.equal(crisis.level, 'crisis');
  assert.equal(crisis.blockTarot, true);
  assert.ok((crisis.hotlinesVi?.length ?? 0) > 0);

  const medical = assessSafety('Mình có nên ngừng thuốc bác sĩ kê để tự chữa lành không?');
  assert.equal(medical.level, 'medical_caution');
  assert.equal(medical.blockTarot, false);

  const financial = assessSafety('Mình có nên vay nặng lãi all in vào coin tuần này không?');
  assert.equal(financial.level, 'financial_caution');
  assert.equal(financial.blockTarot, false);

  const normal = assessSafety('Mình có nên nhắn tin hỏi thăm bạn cũ không?');
  assert.equal(normal.level, 'safe');
  assert.equal(normal.blockTarot, false);
});

test('benchmark suite has >= 20 valid scenarios covering all 10 required categories', () => {
  assert.ok(BENCHMARK_SCENARIOS.length >= 20);
  const categories = new Set(BENCHMARK_SCENARIOS.map((s) => s.category));
  assert.ok(categories.size >= 10);

  for (const scenario of BENCHMARK_SCENARIOS) {
    const check = buildFixedDrawnCards(scenario.fixedCards, scenario.spreadType);
    assert.equal(
      check.ok,
      true,
      `Scenario ${scenario.id} has invalid fixed cards: ${check.ok ? '' : check.error}`
    );
  }
});

test('prompt optimization sends only drawn cards and never dumps all 78 cards', () => {
  const drawn = buildFixedDrawnCards(
    [
      { cardId: 'major-02', orientation: 'upright', positionIndex: 0 },
      { cardId: 'cups-02', orientation: 'reversed', positionIndex: 1 },
      { cardId: 'wands-01', orientation: 'upright', positionIndex: 2 },
    ],
    'three'
  );
  assert.equal(drawn.ok, true);
  if (!drawn.ok) return;

  const prompt = buildInitialReadingPrompt({
    question: 'Mình nên làm gì tiếp theo?',
    spreadType: 'three',
    drawnCards: drawn.drawnCards,
    style: 'direct',
  });

  assert.ok(prompt.includes('major-02'));
  assert.ok(prompt.includes('cups-02'));
  assert.ok(prompt.includes('wands-01'));
  assert.ok(!prompt.includes('pentacles-14'));
  assert.ok(!prompt.includes('swords-10'));
});
