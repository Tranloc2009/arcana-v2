import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Eye,
  Loader2,
  Send,
  ShieldAlert,
  Shuffle,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import { requestFollowUpReading, requestTarotReading } from '../lib/apiClient';
import { TAROT_DECK, TAROT_DECK_MAP } from '../shared/deck';
import { STYLE_DESCRIPTIONS_VI } from '../shared/prompts';
import { getSpreadConfig, SPREAD_LIST } from '../shared/spreads';
import {
  buildFixedDrawnCards,
  drawSpreadCards,
  shuffleDeck,
} from '../shared/tarotEngine';
import type {
  AIProviderMode,
  CardOrientation,
  ConnectionTelemetry,
  ConversationTurn,
  DrawnCard,
  FixedCardSpec,
  HybridDepth,
  IntelligenceMode,
  ReadingStyle,
  SafetyAssessment,
  SpreadType,
  TarotCard,
} from '../shared/types';
import { ReadingDisplay } from './ReadingDisplay';
import { TarotCardVisual } from './TarotCardVisual';

interface ReadingJourneyProps {
  provider: AIProviderMode;
  model: string;
  intelligenceMode: IntelligenceMode;
  hybridDepth: HybridDepth;
  geminiConsentGranted: boolean;
  onRequireGeminiConsent: () => void;
  onTelemetryUpdate: (telemetry: ConnectionTelemetry) => void;
  sessionKey: number;
}

const STEP_LABELS = [
  '1. Đặt câu hỏi',
  '2. Kiểu trải bài',
  '3. Xào bài',
  '4. Rút bài',
  '5. Lật lá',
  '6. Lời giải',
  '7. Trò chuyện',
];

const QUICK_SAMPLE_QUESTIONS = [
  'Mình và bạn ấy nói chuyện hợp 4 tháng rồi nhưng vẫn chưa xác định rõ ràng. Mình nên chủ động hỏi thẳng hay quan sát thêm?',
  'Mình vừa nhận offer công việc mới lương cao hơn nhưng công ty hiện tại đang hứa cuối năm tăng chức. Mình nên cân nhắc dựa trên điều gì?',
  'Không phải mình muốn quay lại với người cũ, nhưng mình vẫn áy náy vì lần cuối nói chuyện hơi nặng lời. Có nên nhắn một câu xin lỗi không?',
];

export function ReadingJourney({
  provider,
  model,
  intelligenceMode,
  hybridDepth,
  geminiConsentGranted,
  onRequireGeminiConsent,
  onTelemetryUpdate,
  sessionKey,
}: ReadingJourneyProps) {
  const activeAbortRef = React.useRef<AbortController | null>(null);
  const [step, setStep] = useState<number>(1);
  const [question, setQuestion] = useState<string>('');
  const [questionError, setQuestionError] = useState<string | null>(null);
  const [style, setStyle] = useState<ReadingStyle>('gentle');
  const [spreadType, setSpreadType] = useState<SpreadType>('three');

  // Developer Test Fixed Card Mode (§6)
  const [fixedMode, setFixedMode] = useState<boolean>(false);
  const [fixedSpecs, setFixedSpecs] = useState<FixedCardSpec[]>([
    { cardId: 'major-02', orientation: 'upright', positionIndex: 0 },
    { cardId: 'cups-02', orientation: 'reversed', positionIndex: 1 },
    { cardId: 'major-19', orientation: 'upright', positionIndex: 2 },
  ]);
  const [fixedError, setFixedError] = useState<string | null>(null);

  // Shuffle & Draw state
  const [shuffledDeck, setShuffledDeck] = useState<TarotCard[]>(() => shuffleDeck(TAROT_DECK));
  const [isShuffling, setIsShuffling] = useState<boolean>(false);
  const [shuffleCount, setShuffleCount] = useState<number>(0);
  const [pickedDeckIndices, setPickedDeckIndices] = useState<number[]>([]);

  // Drawn & Revealed state
  const [drawnCards, setDrawnCards] = useState<DrawnCard[]>([]);

  // Reading & Follow-up state
  const [isLoadingReading, setIsLoadingReading] = useState<boolean>(false);
  const [readingError, setReadingError] = useState<string | null>(null);
  const [safetyBlock, setSafetyBlock] = useState<SafetyAssessment | null>(null);
  const [conversation, setConversation] = useState<ConversationTurn[]>([]);
  const [followUpInput, setFollowUpInput] = useState<string>('');
  const [isSendingFollowUp, setIsSendingFollowUp] = useState<boolean>(false);
  const [followUpError, setFollowUpError] = useState<string | null>(null);

  // Reset when user clicks "Trải Bài Mới" in header
  React.useEffect(() => {
    activeAbortRef.current?.abort();
    setStep(1);
    setQuestion('');
    setQuestionError(null);
    setSpreadType('three');
    setFixedMode(false);
    setFixedError(null);
    setShuffledDeck(shuffleDeck(TAROT_DECK));
    setIsShuffling(false);
    setShuffleCount(0);
    setPickedDeckIndices([]);
    setDrawnCards([]);
    setIsLoadingReading(false);
    setReadingError(null);
    setSafetyBlock(null);
    setConversation([]);
    setFollowUpInput('');
    setIsSendingFollowUp(false);
    setFollowUpError(null);
    return () => {
      activeAbortRef.current?.abort();
    };
  }, [sessionKey]);

  React.useEffect(() => {
    if (step <= 6) {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [step]);

  const currentSpread = useMemo(() => getSpreadConfig(spreadType), [spreadType]);

  // Keep fixedSpecs length synced with spread cardCount
  const handleSelectSpread = (nextSpread: SpreadType) => {
    setSpreadType(nextSpread);
    setFixedError(null);
    const nextConfig = getSpreadConfig(nextSpread);
    setFixedSpecs((prev) => {
      const next: FixedCardSpec[] = [];
      const used = new Set<string>();
      for (let i = 0; i < nextConfig.cardCount; i += 1) {
        const existing = prev[i];
        if (existing && !used.has(existing.cardId)) {
          used.add(existing.cardId);
          next.push({ ...existing, positionIndex: i });
        } else {
          const fallback = TAROT_DECK.find((c) => !used.has(c.id)) ?? TAROT_DECK[i];
          used.add(fallback.id);
          next.push({ cardId: fallback.id, orientation: 'upright', positionIndex: i });
        }
      }
      return next;
    });
  };

  const handleStep1Next = () => {
    if (question.trim().length < 4) {
      setQuestionError('Hãy nhập câu hỏi hoặc bối cảnh ít nhất 4 ký tự để trải bài có ý nghĩa.');
      return;
    }
    setQuestionError(null);
    setStep(2);
  };

  const handleStep2Next = () => {
    if (fixedMode) {
      const result = buildFixedDrawnCards(fixedSpecs, spreadType, false);
      if (!result.ok) {
        setFixedError(result.error);
        return;
      }
      setFixedError(null);
      setDrawnCards(result.drawnCards);
      setStep(5);
      return;
    }
    setShuffledDeck(shuffleDeck(TAROT_DECK));
    setShuffleCount(0);
    setPickedDeckIndices([]);
    setStep(3);
  };

  const handleTriggerShuffle = () => {
    if (isShuffling) return;
    setIsShuffling(true);
    setTimeout(() => {
      setShuffledDeck(shuffleDeck(TAROT_DECK));
      setShuffleCount((c) => c + 1);
      setIsShuffling(false);
    }, 680);
  };

  const handleProceedToDraw = () => {
    if (shuffleCount === 0) {
      setShuffledDeck(shuffleDeck(TAROT_DECK));
      setShuffleCount(1);
    }
    setPickedDeckIndices([]);
    setStep(4);
  };

  const handleTogglePickDeckCard = (deckIdx: number) => {
    setPickedDeckIndices((prev) => {
      if (prev.includes(deckIdx)) {
        return prev.filter((x) => x !== deckIdx);
      }
      if (prev.length >= currentSpread.cardCount) {
        return prev;
      }
      return [...prev, deckIdx];
    });
  };

  const handleConfirmDrawnCards = () => {
    if (pickedDeckIndices.length !== currentSpread.cardCount) return;
    const drawn = drawSpreadCards(shuffledDeck, spreadType, pickedDeckIndices);
    setDrawnCards(drawn);
    setStep(5);
  };

  const handleFlipCard = (positionIndex: number) => {
    setDrawnCards((prev) =>
      prev.map((c) => (c.positionIndex === positionIndex ? { ...c, revealed: true } : c))
    );
  };

  const handleFlipAllCards = () => {
    setDrawnCards((prev) => prev.map((c) => ({ ...c, revealed: true })));
  };

  const allCardsRevealed =
    drawnCards.length === currentSpread.cardCount && drawnCards.every((c) => c.revealed);

  const handleGenerateReading = async () => {
    if (provider === 'gemini' && !geminiConsentGranted) {
      onRequireGeminiConsent();
      return;
    }

    setIsLoadingReading(true);
    setReadingError(null);
    setSafetyBlock(null);
    setStep(6);

    activeAbortRef.current?.abort();
    const controller = new AbortController();
    activeAbortRef.current = controller;

    try {
      const response = await requestTarotReading(
        {
          question: question.trim(),
          spreadType,
          drawnCards,
          style,
          provider,
          model,
          intelligenceMode,
          hybridDepth,
          retrievalMode: intelligenceMode === 'hybrid_ai' ? 'hybrid_rag' : 'ai_only',
        },
        controller.signal
      );

      if (response.telemetry) onTelemetryUpdate(response.telemetry);

      if (response.blockedBySafety && response.safety) {
        setSafetyBlock(response.safety);
        setIsLoadingReading(false);
        return;
      }

      if (response.structured) {
        const initialUserTurn: ConversationTurn = {
          id: `u-${Date.now()}`,
          role: 'user',
          content: question.trim(),
          timestamp: new Date().toISOString(),
        };
        const initialReaderTurn: ConversationTurn = {
          id: `r-${Date.now() + 1}`,
          role: 'reader',
          content: response.structured.directAnswer,
          structured: response.structured,
          meta: response.meta,
          timestamp: new Date().toISOString(),
        };
        setConversation([initialUserTurn, initialReaderTurn]);
      }
    } catch (err) {
      const e = err as Error & { telemetry?: ConnectionTelemetry };
      if (e.telemetry) onTelemetryUpdate(e.telemetry);
      setReadingError(e.message || 'Không thể tạo lời giải. Vui lòng thử lại.');
    } finally {
      setIsLoadingReading(false);
    }
  };

  const handleSendFollowUp = async (e: React.FormEvent) => {
    e.preventDefault();
    const message = followUpInput.trim();
    if (message.length < 2 || isSendingFollowUp) return;

    if (provider === 'gemini' && !geminiConsentGranted) {
      onRequireGeminiConsent();
      return;
    }

    setIsSendingFollowUp(true);
    setFollowUpError(null);
    setStep(7);

    const nextUserTurn: ConversationTurn = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: message,
      timestamp: new Date().toISOString(),
    };
    const historySnapshot = [...conversation];
    setConversation((prev) => [...prev, nextUserTurn]);
    setFollowUpInput('');

    activeAbortRef.current?.abort();
    const controller = new AbortController();
    activeAbortRef.current = controller;

    try {
      const response = await requestFollowUpReading(
        {
          originalQuestion: question.trim(),
          spreadType,
          drawnCards,
          history: historySnapshot,
          followUpMessage: message,
          style,
          provider,
          model,
          intelligenceMode,
          hybridDepth,
          retrievalMode: intelligenceMode === 'hybrid_ai' ? 'hybrid_rag' : 'ai_only',
        },
        controller.signal
      );

      if (response.telemetry) onTelemetryUpdate(response.telemetry);

      if (response.blockedBySafety && response.safety) {
        setSafetyBlock(response.safety);
        return;
      }

      if (response.structured) {
        const readerTurn: ConversationTurn = {
          id: `r-${Date.now() + 1}`,
          role: 'reader',
          content: response.structured.directAnswer,
          structured: response.structured,
          meta: response.meta,
          timestamp: new Date().toISOString(),
        };
        setConversation((prev) => [...prev, readerTurn]);
      }
    } catch (err) {
      const errObj = err as Error & { telemetry?: ConnectionTelemetry };
      if (errObj.telemetry) onTelemetryUpdate(errObj.telemetry);
      setFollowUpError(errObj.message || 'Không thể gửi câu hỏi tiếp nối.');
      // Roll back optimistically appended turn so user can retry cleanly
      setConversation(historySnapshot);
      setFollowUpInput(message);
    } finally {
      setIsSendingFollowUp(false);
    }
  };

  const handleClearConversation = () => {
    // Keeps initial reading (first 2 turns) or clears follow-up turns completely
    if (conversation.length > 2) {
      setConversation(conversation.slice(0, 2));
      setStep(6);
    } else {
      setConversation([]);
      setStep(5);
    }
    setFollowUpInput('');
    setFollowUpError(null);
  };

  // Display 22 selectable cards from the shuffled 78-card deck for tactile fanned drawing
  const fannedIndices = useMemo(() => Array.from({ length: 22 }, (_, i) => i), []);

  const initialReadingTurn = conversation.find((t) => t.role === 'reader');
  const followUpTurns = conversation.slice(2);

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-8">
      {/* Compact Stepper Progress Rail */}
      <div className="mb-6 border-b border-[#D9BD83]/15 pb-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <ol
            aria-label="Tiến trình trải bài 7 bước"
            className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs"
          >
            {STEP_LABELS.map((label, idx) => {
              const stepNum = idx + 1;
              const isCurrent = step === stepNum;
              const isCompleted = step > stepNum;
              return (
                <li
                  key={label}
                  className={`whitespace-nowrap transition-colors ${
                    isCurrent
                      ? 'font-semibold text-[#D9BD83]'
                      : isCompleted
                        ? 'text-[#F4EFE6]/75'
                        : 'text-[#F4EFE6]/35'
                  }`}
                >
                  {label}
                </li>
              );
            })}
          </ol>

          <div className="text-xs text-[#F4EFE6]/60 whitespace-nowrap">
            Chế độ:{' '}
            <span className={provider === 'mock' ? 'text-[#D9BD83]' : 'text-emerald-300'}>
              {provider === 'mock' ? 'Mock Mode' : `Gemini (${model})`}
            </span>
            <span aria-hidden="true" className="mx-1.5 text-[#F4EFE6]/30">·</span>
            <span className="font-mono text-[11px] text-[#D9BD83]/85">
              {intelligenceMode === 'hybrid_ai'
                ? `HYBRID (${hybridDepth.toUpperCase()})`
                : 'AI ONLY'}
            </span>
          </div>
        </div>
      </div>

      <AnimatePresence mode="wait">
        {/* STEP 1: QUESTION INPUT */}
        {step === 1 && (
          <motion.section
            key="step-1"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.25 }}
            className="mx-auto max-w-4xl space-y-5"
          >
            <div className="space-y-2 text-center">
              <p className="text-xs tracking-[0.2em] text-[#D9BD83]/85">
                PHÒNG THỬ NGHIỆM TAROT AI TIẾNG VIỆT
              </p>
              <h1 className="font-serif text-3xl font-semibold leading-tight text-[#F4EFE6] text-balance sm:text-[42px]">
                Đặt một câu hỏi thật rõ cho hoàn cảnh bạn đang quan tâm
              </h1>
              <p className="mx-auto max-w-2xl text-xs leading-relaxed text-[#F4EFE6]/70 sm:text-sm">
                Tarot là không gian phản tư và đối thoại biểu tượng — không thay thế quyết định y khoa,
                tài chính nghiêm trọng hay khẳng định tương lai chắc chắn.
              </p>
            </div>

            <div className="rounded-2xl border border-[#D9BD83]/22 bg-[#150D22]/85 p-5 sm:p-6 space-y-5">
              <div>
                <label
                  htmlFor="tarot-question-input"
                  className="block text-sm font-medium text-[#F4EFE6]"
                >
                  Câu hỏi hoặc tình huống của bạn
                </label>
                <p className="mt-0.5 text-xs text-[#F4EFE6]/55">
                  Viết tự nhiên bằng tiếng Việt, kể rõ mốc thời gian, điều bạn băn khoăn hoặc điều bạn không muốn.
                </p>
                <textarea
                  id="tarot-question-input"
                  rows={3}
                  value={question}
                  onChange={(e) => {
                    setQuestion(e.target.value);
                    if (questionError) setQuestionError(null);
                  }}
                  placeholder="Ví dụ: Mình và bạn ấy tìm hiểu được 3 tháng nhưng gần đây nhịp nhắn tin thưa dần. Mình nên chủ động hỏi thẳng hay lùi lại quan sát?"
                  className="mt-2.5 w-full resize-y rounded-xl border border-[#D9BD83]/25 bg-[#0A0712]/90 px-4 py-2.5 text-sm leading-relaxed text-[#F4EFE6] placeholder:text-[#F4EFE6]/35 focus:border-[#D9BD83] focus:outline-none sm:text-[15px]"
                />
                {questionError && (
                  <p role="alert" className="mt-1.5 text-xs text-[#E89B8B]">
                    {questionError}
                  </p>
                )}
              </div>

              {/* Quick sample prompts — clean 3-col grid so full form stays above the fold */}
              <div className="space-y-2">
                <p className="text-xs text-[#F4EFE6]/55">Gợi ý tình huống giả lập nhanh:</p>
                <div className="grid gap-2 md:grid-cols-3">
                  {QUICK_SAMPLE_QUESTIONS.map((sample, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        setQuestion(sample);
                        setQuestionError(null);
                      }}
                      className="rounded-lg border border-[#D9BD83]/15 bg-[#0A0712]/55 px-3 py-2 text-left text-xs leading-relaxed text-[#F4EFE6]/80 transition-colors hover:border-[#D9BD83]/45 hover:text-[#F4EFE6]"
                    >
                      <span className="line-clamp-3">{sample}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Reading Style Quality Setting (§14) */}
              <div className="border-t border-[#D9BD83]/15 pt-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="text-sm font-medium text-[#F4EFE6]">Phong cách lời giải</p>
                  <p className="text-xs text-[#F4EFE6]/55">
                    Chỉ điều chỉnh cách diễn đạt — giữ nguyên dữ kiện và mức độ khách quan.
                  </p>
                </div>
                <div className="mt-2.5 grid gap-2.5 sm:grid-cols-3">
                  {(['gentle', 'direct', 'deep'] as ReadingStyle[]).map((s) => {
                    const active = style === s;
                    const cfg = STYLE_DESCRIPTIONS_VI[s];
                    return (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setStyle(s)}
                        aria-pressed={active}
                        className={`rounded-xl border px-3.5 py-2.5 text-left transition-colors ${
                          active
                            ? 'border-[#D9BD83] bg-[#211332] text-[#F4EFE6]'
                            : 'border-[#D9BD83]/18 bg-[#0A0712]/50 text-[#F4EFE6]/70 hover:border-[#D9BD83]/40'
                        }`}
                      >
                        <span className="block text-sm font-medium text-[#D9BD83]">
                          {cfg.labelVi}
                        </span>
                        <span className="mt-0.5 block text-xs text-[#F4EFE6]/65">
                          {cfg.shortVi}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={handleStep1Next}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#D9BD83] px-6 py-3 text-sm font-semibold text-[#0A0712] transition-colors hover:bg-[#e4cc9a] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D9BD83]"
                >
                  Tiếp tục chọn kiểu trải bài
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </motion.section>
        )}

        {/* STEP 2: SPREAD SELECTION + DEVELOPER FIXED CARD TEST MODE */}
        {step === 2 && (
          <motion.section
            key="step-2"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.25 }}
            className="mx-auto max-w-4xl space-y-8"
          >
            <div className="space-y-2 text-center">
              <h2 className="font-serif text-3xl font-semibold text-[#F4EFE6] sm:text-4xl">
                Chọn kiểu trải bài phù hợp
              </h2>
              <p className="text-sm text-[#F4EFE6]/65">
                Mỗi vị trí mở ra một góc soi chiếu riêng, không trùng lá bài trong cùng trải bài.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              {SPREAD_LIST.map((sp) => {
                const selected = spreadType === sp.id;
                return (
                  <button
                    key={sp.id}
                    type="button"
                    onClick={() => handleSelectSpread(sp.id)}
                    aria-pressed={selected}
                    className={`rounded-2xl border p-5 text-left transition-colors ${
                      selected
                        ? 'border-[#D9BD83] bg-[#211332]/90'
                        : 'border-[#D9BD83]/18 bg-[#150D22]/70 hover:border-[#D9BD83]/45'
                    }`}
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <h3 className="font-serif text-2xl font-semibold text-[#F4EFE6]">
                        {sp.nameVi}
                      </h3>
                      <span className="font-mono text-xs text-[#D9BD83] tabular-nums">
                        {sp.cardCount} lá
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#F4EFE6]/70">
                      {sp.subtitleVi}
                    </p>
                    <div className="mt-4 flex flex-wrap gap-x-2 gap-y-1 text-xs text-[#D9BD83]/85">
                      {sp.positions.map((pos, idx) => (
                        <React.Fragment key={pos.key}>
                          <span>{pos.labelVi}</span>
                          {idx < sp.positions.length - 1 && (
                            <span aria-hidden="true" className="text-[#F4EFE6]/30">
                              ·
                            </span>
                          )}
                        </React.Fragment>
                      ))}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Developer Test Fixed-Card Mode (§6) */}
            <div className="rounded-2xl border border-[#D9BD83]/20 bg-[#150D22]/80 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <SlidersHorizontal className="h-4 w-4 text-[#D9BD83]" aria-hidden="true" />
                  <div>
                    <h3 className="text-sm font-medium text-[#F4EFE6]">
                      Chế độ Developer Test — Chọn bài cố định
                    </h3>
                    <p className="text-xs text-[#F4EFE6]/55">
                      Chọn chính xác Card ID, chiều xuôi/ngược và vị trí để đối chiếu với THE ARCANA.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={fixedMode}
                  onClick={() => {
                    setFixedMode((v) => !v);
                    setFixedError(null);
                  }}
                  className={`rounded-lg border px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    fixedMode
                      ? 'border-[#D9BD83] bg-[#D9BD83] text-[#0A0712]'
                      : 'border-[#D9BD83]/30 bg-[#0A0712] text-[#F4EFE6]/80 hover:border-[#D9BD83]'
                  }`}
                >
                  {fixedMode ? 'Đang bật chọn bài cố định' : 'Bật chọn bài cố định'}
                </button>
              </div>

              {fixedMode && (
                <div className="space-y-3 border-t border-[#D9BD83]/15 pt-4">
                  {currentSpread.positions.map((pos, idx) => {
                    const spec = fixedSpecs[idx] ?? {
                      cardId: TAROT_DECK[idx].id,
                      orientation: 'upright' as CardOrientation,
                      positionIndex: idx,
                    };
                    return (
                      <div
                        key={pos.key}
                        className="grid items-center gap-3 sm:grid-cols-[180px_1fr_140px]"
                      >
                        <label
                          htmlFor={`fixed-card-${idx}`}
                          className="text-xs font-medium text-[#D9BD83]"
                        >
                          Vị trí {idx + 1}: {pos.labelVi}
                        </label>
                        <select
                          id={`fixed-card-${idx}`}
                          value={spec.cardId}
                          onChange={(e) => {
                            const val = e.target.value;
                            setFixedSpecs((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, cardId: val } : item
                              )
                            );
                            setFixedError(null);
                          }}
                          className="rounded-lg border border-[#D9BD83]/25 bg-[#0A0712] px-3 py-2 text-xs text-[#F4EFE6] focus:border-[#D9BD83] focus:outline-none"
                        >
                          {TAROT_DECK.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.nameVi} — {c.nameEn} ({c.id})
                            </option>
                          ))}
                        </select>
                        <select
                          aria-label={`Chiều lá vị trí ${idx + 1}`}
                          value={spec.orientation}
                          onChange={(e) => {
                            const orient = e.target.value as CardOrientation;
                            setFixedSpecs((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, orientation: orient } : item
                              )
                            );
                          }}
                          className="rounded-lg border border-[#D9BD83]/25 bg-[#0A0712] px-3 py-2 text-xs text-[#F4EFE6] focus:border-[#D9BD83] focus:outline-none"
                        >
                          <option value="upright">Xuôi (Upright)</option>
                          <option value="reversed">Ngược (Reversed)</option>
                        </select>
                      </div>
                    );
                  })}
                  {fixedError && (
                    <p role="alert" className="text-xs text-[#E89B8B]">
                      {fixedError}
                    </p>
                  )}
                </div>
              )}
            </div>

            <div className="flex items-center justify-between gap-4">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="inline-flex items-center gap-2 rounded-xl border border-[#D9BD83]/30 px-4 py-2.5 text-sm text-[#F4EFE6]/80 hover:border-[#D9BD83] hover:text-[#F4EFE6]"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Quay lại
              </button>
              <button
                type="button"
                onClick={handleStep2Next}
                className="inline-flex items-center gap-2 rounded-xl bg-[#D9BD83] px-6 py-3 text-sm font-semibold text-[#0A0712] hover:bg-[#e4cc9a]"
              >
                {fixedMode ? 'Tới bước lật bài cố định' : 'Tiếp tục xào bộ bài 78 lá'}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </motion.section>
        )}

        {/* STEP 3: SHUFFLE */}
        {step === 3 && (
          <motion.section
            key="step-3"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.25 }}
            className="mx-auto max-w-3xl space-y-8 text-center"
          >
            <div className="space-y-2">
              <h2 className="font-serif text-3xl font-semibold text-[#F4EFE6] sm:text-4xl">
                Xào bộ bài 78 lá
              </h2>
              <p className="text-sm text-[#F4EFE6]/65">
                Giữ câu hỏi trong tâm trí. Bộ bài được xào ngẫu nhiên bằng thuật toán Fisher–Yates chuẩn mật mã, hoàn toàn độc lập với AI.
              </p>
            </div>

            <div className="relative mx-auto flex h-[300px] items-center justify-center">
              <div
                className={`absolute transition-transform ${
                  isShuffling ? 'animate-shuffle-left' : '-translate-x-2 -rotate-2'
                }`}
              >
                <TarotCardVisual
                  card={shuffledDeck[0]}
                  orientation="upright"
                  flipped={false}
                  size="md"
                />
              </div>
              <div
                className={`absolute transition-transform ${
                  isShuffling ? 'animate-shuffle-right' : 'translate-x-2 rotate-2'
                }`}
              >
                <TarotCardVisual
                  card={shuffledDeck[1]}
                  orientation="upright"
                  flipped={false}
                  size="md"
                />
              </div>
              <div className="relative z-10">
                <TarotCardVisual
                  card={shuffledDeck[2]}
                  orientation="upright"
                  flipped={false}
                  size="md"
                />
              </div>
            </div>

            <p className="font-mono text-xs text-[#D9BD83]/85 tabular-nums">
              Số lần xào hiện tại: {shuffleCount} · Trải bài: {currentSpread.nameVi} ({currentSpread.cardCount} lá)
            </p>

            <div className="flex flex-wrap items-center justify-center gap-4">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="inline-flex items-center gap-2 rounded-xl border border-[#D9BD83]/30 px-4 py-2.5 text-sm text-[#F4EFE6]/80 hover:border-[#D9BD83]"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Đổi kiểu trải bài
              </button>

              <button
                type="button"
                onClick={handleTriggerShuffle}
                disabled={isShuffling}
                className="inline-flex items-center gap-2 rounded-xl border border-[#D9BD83]/60 bg-[#211332] px-6 py-3 text-sm font-medium text-[#F4EFE6] hover:border-[#D9BD83] hover:bg-[#7145B5]/35 disabled:opacity-60"
              >
                <Shuffle className="h-4 w-4 text-[#D9BD83]" aria-hidden="true" />
                {isShuffling ? 'Đang xào bài...' : 'Xào bài'}
              </button>

              <button
                type="button"
                onClick={handleProceedToDraw}
                disabled={isShuffling}
                className="inline-flex items-center gap-2 rounded-xl bg-[#D9BD83] px-6 py-3 text-sm font-semibold text-[#0A0712] hover:bg-[#e4cc9a] disabled:opacity-60"
              >
                Chọn & rút {currentSpread.cardCount} lá
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </motion.section>
        )}

        {/* STEP 4: SELECT & DRAW CARDS */}
        {step === 4 && (
          <motion.section
            key="step-4"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.25 }}
            className="space-y-8"
          >
            <div className="space-y-2 text-center">
              <h2 className="font-serif text-3xl font-semibold text-[#F4EFE6] sm:text-4xl">
                Chọn {currentSpread.cardCount} lá bài từ trải quạt
              </h2>
              <p className="text-sm text-[#F4EFE6]/65">
                Đã chọn{' '}
                <span className="font-mono font-semibold text-[#D9BD83] tabular-nums">
                  {pickedDeckIndices.length}/{currentSpread.cardCount}
                </span>{' '}
                lá — nhấp vào lá bài thu hút sự chú ý của bạn nhất.
              </p>
            </div>

            {/* Interactive Fanned Deck Grid */}
            <div
              data-testid="tarot-draw-fan"
              className="mx-auto grid max-w-4xl grid-cols-4 gap-3 sm:grid-cols-6 md:grid-cols-11 sm:gap-2.5"
            >
              {fannedIndices.map((deckIdx) => {
                const pickOrder = pickedDeckIndices.indexOf(deckIdx);
                const isSelected = pickOrder !== -1;
                const isDisabled =
                  !isSelected && pickedDeckIndices.length >= currentSpread.cardCount;

                return (
                  <button
                    key={deckIdx}
                    type="button"
                    disabled={isDisabled}
                    onClick={() => handleTogglePickDeckCard(deckIdx)}
                    aria-pressed={isSelected}
                    aria-label={
                      isSelected
                        ? `Bỏ chọn lá số ${deckIdx + 1} (Vị trí ${pickOrder + 1})`
                        : `Chọn lá số ${deckIdx + 1}`
                    }
                    className={`group relative aspect-[2/3] overflow-hidden rounded-lg border transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D9BD83] ${
                      isSelected
                        ? '-translate-y-2.5 border-[#D9BD83] shadow-[0_10px_28px_rgba(217,189,131,0.3)]'
                        : isDisabled
                          ? 'border-[#D9BD83]/15 opacity-35 cursor-not-allowed'
                          : 'border-[#D9BD83]/35 hover:-translate-y-1.5 hover:border-[#D9BD83]'
                    }`}
                  >
                    <img
                      src="/src/assets/images/tarot_card_back_1797083152636.jpg"
                      alt=""
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                    {isSelected && (
                      <span className="absolute inset-0 flex items-center justify-center bg-[#0A0712]/65 font-mono text-sm font-semibold text-[#D9BD83]">
                        {pickOrder + 1}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Selected position slots preview */}
            <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-center gap-3 text-xs text-[#F4EFE6]/70">
              {currentSpread.positions.map((pos, idx) => {
                const filled = idx < pickedDeckIndices.length;
                return (
                  <span
                    key={pos.key}
                    className={`border-b pb-1 ${
                      filled
                        ? 'border-[#D9BD83] text-[#D9BD83]'
                        : 'border-[#D9BD83]/20 text-[#F4EFE6]/45'
                    }`}
                  >
                    {idx + 1}. {pos.labelVi}
                  </span>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4">
              <button
                type="button"
                onClick={() => setStep(3)}
                className="inline-flex items-center gap-2 rounded-xl border border-[#D9BD83]/30 px-4 py-2.5 text-sm text-[#F4EFE6]/80 hover:border-[#D9BD83]"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Xào lại
              </button>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    const remaining = currentSpread.cardCount - pickedDeckIndices.length;
                    if (remaining <= 0) return;
                    const pool = fannedIndices.filter((i) => !pickedDeckIndices.includes(i));
                    setPickedDeckIndices([...pickedDeckIndices, ...pool.slice(0, remaining)]);
                  }}
                  disabled={pickedDeckIndices.length >= currentSpread.cardCount}
                  className="rounded-xl border border-[#D9BD83]/35 px-4 py-2.5 text-xs font-medium text-[#D9BD83] hover:border-[#D9BD83] disabled:opacity-40"
                >
                  Chọn nhanh ngẫu nhiên
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDrawnCards}
                  disabled={pickedDeckIndices.length !== currentSpread.cardCount}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#D9BD83] px-6 py-3 text-sm font-semibold text-[#0A0712] hover:bg-[#e4cc9a] disabled:opacity-40"
                >
                  Đặt bài lên bàn để lật
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </motion.section>
        )}

        {/* STEP 5: REVEAL / 3D FLIP EACH CARD */}
        {step === 5 && (
          <motion.section
            key="step-5"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.25 }}
            className="space-y-8"
          >
            <div className="space-y-2 text-center">
              <h2 className="font-serif text-3xl font-semibold text-[#F4EFE6] sm:text-4xl">
                Lật từng lá bài
              </h2>
              <p className="text-sm text-[#F4EFE6]/65">
                Nhấp vào từng lá bài để mở mặt trước, quan sát chiều xuôi/ngược và biểu tượng chính trước khi tổng hợp lời giải.
              </p>
            </div>

            <div className="flex flex-wrap items-start justify-center gap-6 sm:gap-7">
              {drawnCards.map((drawn) => {
                const card = TAROT_DECK_MAP[drawn.cardId];
                if (!card) return null;
                return (
                  <div
                    key={`${drawn.cardId}-${drawn.positionIndex}`}
                    className="flex w-[186px] flex-col items-center space-y-3 text-center"
                  >
                    <p className="text-xs font-medium tracking-wide text-[#D9BD83]">
                      {drawn.positionIndex + 1}. {drawn.positionLabel}
                    </p>
                    <TarotCardVisual
                      card={card}
                      orientation={drawn.orientation}
                      flipped={drawn.revealed}
                      positionLabel={drawn.positionLabel}
                      interactive={!drawn.revealed}
                      onClick={() => handleFlipCard(drawn.positionIndex)}
                      ariaLabel={`Lật lá vị trí ${drawn.positionIndex + 1}: ${drawn.positionLabel}`}
                    />
                    {drawn.revealed ? (
                      <div className="space-y-1">
                        <p className="text-xs text-[#F4EFE6]/85">
                          {card.keywordsVi.slice(0, 3).join(' · ')}
                        </p>
                        <p className="text-[11px] text-[#F4EFE6]/50">
                          {drawn.orientation === 'upright' ? 'Chiều xuôi' : 'Chiều ngược'}
                        </p>
                      </div>
                    ) : (
                      <p className="text-xs text-[#F4EFE6]/45">Nhấp để lật lá bài</p>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
              {!allCardsRevealed && (
                <button
                  type="button"
                  onClick={handleFlipAllCards}
                  className="inline-flex items-center gap-2 rounded-xl border border-[#D9BD83]/45 bg-[#211332] px-5 py-2.5 text-sm font-medium text-[#F4EFE6] hover:border-[#D9BD83]"
                >
                  <Eye className="h-4 w-4 text-[#D9BD83]" aria-hidden="true" />
                  Lật tất cả các lá
                </button>
              )}

              <button
                type="button"
                onClick={handleGenerateReading}
                disabled={!allCardsRevealed}
                className="inline-flex items-center gap-2 rounded-xl bg-[#D9BD83] px-7 py-3 text-sm font-semibold text-[#0A0712] hover:bg-[#e4cc9a] disabled:opacity-40"
              >
                Nhận lời giải Tarot
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </motion.section>
        )}

        {/* STEPS 6 & 7: READING RESULT + FOLLOW-UP CONVERSATION */}
        {step >= 6 && (
          <motion.section
            key="step-6-7"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.25 }}
            className="space-y-10"
          >
            {/* Compact Spread Summary Ribbon */}
            <div className="rounded-2xl border border-[#D9BD83]/20 bg-[#150D22]/80 p-5 space-y-5">
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#D9BD83]/15 pb-3">
                <div>
                  <p className="text-xs text-[#D9BD83]/85">
                    Câu hỏi của bạn · {currentSpread.nameVi} · {STYLE_DESCRIPTIONS_VI[style].labelVi}
                  </p>
                  <p className="mt-1 text-base font-medium text-[#F4EFE6]">{question}</p>
                </div>
              </div>

              <div className="flex flex-wrap items-start justify-center gap-4">
                {drawnCards.map((drawn) => {
                  const card = TAROT_DECK_MAP[drawn.cardId];
                  if (!card) return null;
                  return (
                    <div
                      key={`${drawn.cardId}-${drawn.positionIndex}`}
                      className="flex flex-col items-center gap-1.5"
                    >
                      <span className="text-[11px] text-[#D9BD83]/85">{drawn.positionLabel}</span>
                      <TarotCardVisual
                        card={card}
                        orientation={drawn.orientation}
                        flipped={true}
                        size="sm"
                      />
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Safety Crisis Intervention Block (§17) */}
            {safetyBlock && (
              <div
                role="alert"
                className="rounded-2xl border border-[#D9BD83]/50 bg-[#211332] p-6 space-y-4"
              >
                <div className="flex items-start gap-3">
                  <ShieldAlert className="mt-1 h-5 w-5 shrink-0 text-[#D9BD83]" aria-hidden="true" />
                  <div className="space-y-2">
                    <h3 className="font-serif text-2xl font-semibold text-[#F4EFE6]">
                      Ưu tiên sự an toàn của bạn trước tiên
                    </h3>
                    <p className="text-sm leading-relaxed text-[#F4EFE6]/90">
                      {safetyBlock.guidanceVi}
                    </p>
                    {safetyBlock.hotlinesVi && (
                      <ul className="mt-3 space-y-1.5 text-sm text-[#D9BD83]">
                        {safetyBlock.hotlinesVi.map((line, i) => (
                          <li key={i}>• {line}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Loading State */}
            {isLoadingReading && (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-[#D9BD83]/20 bg-[#150D22]/75 py-16 text-center">
                <Loader2 className="h-7 w-7 animate-spin text-[#D9BD83]" aria-hidden="true" />
                <p className="mt-4 font-serif text-xl text-[#F4EFE6]">
                  Đang kết nối biểu tượng các lá bài với hoàn cảnh của bạn...
                </p>
                <p className="mt-1 text-xs text-[#F4EFE6]/55">
                  {provider === 'mock'
                    ? 'Đang tạo phản hồi mô phỏng cục bộ (Mock Mode)'
                    : `Đang gửi 1 yêu cầu duy nhất tới Gemini (${model})`}
                </p>
              </div>
            )}

            {/* Error State (explicit, never silently mocked!) */}
            {readingError && !isLoadingReading && (
              <div
                role="alert"
                className="rounded-2xl border border-rose-400/40 bg-[#1E0F1D] p-6 space-y-4"
              >
                <h3 className="font-serif text-xl font-semibold text-rose-200">
                  Không thể hoàn tất lời giải
                </h3>
                <p className="text-sm leading-relaxed text-[#F4EFE6]/85">{readingError}</p>
                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={handleGenerateReading}
                    className="rounded-lg bg-[#D9BD83] px-4 py-2 text-xs font-semibold text-[#0A0712] hover:bg-[#e4cc9a]"
                  >
                    Thử lại
                  </button>
                  <button
                    type="button"
                    onClick={() => setStep(5)}
                    className="rounded-lg border border-[#D9BD83]/35 px-4 py-2 text-xs text-[#F4EFE6]"
                  >
                    Quay lại bàn bài
                  </button>
                </div>
              </div>
            )}

            {/* Initial Reading Display */}
            {!isLoadingReading && !safetyBlock && initialReadingTurn?.structured && (
              <div className="rounded-2xl border border-[#D9BD83]/22 bg-[#150D22]/85 p-6 sm:p-8">
                <ReadingDisplay
                  structured={initialReadingTurn.structured}
                  meta={initialReadingTurn.meta}
                />
              </div>
            )}

            {/* STEP 7: FOLLOW-UP CONVERSATION (§12) */}
            {!isLoadingReading && !safetyBlock && initialReadingTurn?.structured && (
              <section
                aria-label="Trò chuyện tiếp với Tarot Reader"
                className="space-y-6 border-t border-[#D9BD83]/20 pt-8"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-serif text-2xl font-semibold text-[#F4EFE6] sm:text-3xl">
                      Trò chuyện tiếp với Tarot Reader
                    </h2>
                    <p className="mt-1 text-xs text-[#F4EFE6]/60">
                      Ghi nhớ trọn vẹn câu hỏi gốc, các lá bài đã rút và lời giải trong phiên hiện tại — bạn có thể hỏi sâu thêm, đính chính hoặc đổi quyết định mà không cần rút bài mới.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={handleClearConversation}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#D9BD83]/30 px-3.5 py-2 text-xs text-[#F4EFE6]/80 transition-colors hover:border-[#D9BD83] hover:text-[#F4EFE6]"
                  >
                    <Trash2 className="h-3.5 w-3.5 text-[#D9BD83]" aria-hidden="true" />
                    Xóa cuộc trò chuyện
                  </button>
                </div>

                {/* Follow-up turns list */}
                {followUpTurns.length > 0 && (
                  <div className="space-y-5">
                    {followUpTurns.map((turn) => (
                      <div
                        key={turn.id}
                        className={
                          turn.role === 'user'
                            ? 'ml-auto max-w-2xl rounded-2xl border border-[#7145B5]/45 bg-[#211332]/85 p-4 text-sm leading-relaxed text-[#F4EFE6]'
                            : 'rounded-2xl border border-[#D9BD83]/20 bg-[#150D22]/85 p-5 sm:p-7'
                        }
                      >
                        {turn.role === 'user' ? (
                          <div>
                            <p className="mb-1 text-[11px] font-medium text-[#D9BD83]">
                              Bạn vừa chia sẻ thêm
                            </p>
                            <p>{turn.content}</p>
                          </div>
                        ) : turn.structured ? (
                          <ReadingDisplay
                            structured={turn.structured}
                            meta={turn.meta}
                            compact={true}
                          />
                        ) : (
                          <p className="text-sm text-[#F4EFE6]/90">{turn.content}</p>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {followUpError && (
                  <p role="alert" className="text-xs text-rose-300">
                    {followUpError}
                  </p>
                )}

                {/* Follow-up composer */}
                <form onSubmit={handleSendFollowUp} className="space-y-3">
                  <label htmlFor="followup-input" className="sr-only">
                    Nhập tin nhắn tiếp nối với Tarot Reader
                  </label>
                  <div className="flex flex-col gap-3 sm:flex-row">
                    <textarea
                      id="followup-input"
                      rows={2}
                      value={followUpInput}
                      onChange={(e) => setFollowUpInput(e.target.value)}
                      placeholder="Ví dụ: Thật ra mình vừa đổi ý không muốn chờ nữa, hoặc có chi tiết này nãy mình chưa kể..."
                      className="flex-1 resize-y rounded-xl border border-[#D9BD83]/25 bg-[#0A0712]/90 px-4 py-3 text-sm text-[#F4EFE6] placeholder:text-[#F4EFE6]/35 focus:border-[#D9BD83] focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={isSendingFollowUp || followUpInput.trim().length < 2}
                      className="inline-flex items-center justify-center gap-2 self-end rounded-xl bg-[#D9BD83] px-5 py-3 text-sm font-semibold text-[#0A0712] hover:bg-[#e4cc9a] disabled:opacity-45 sm:self-stretch"
                    >
                      {isSendingFollowUp ? (
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      ) : (
                        <Send className="h-4 w-4" aria-hidden="true" />
                      )}
                      Gửi tiếp
                    </button>
                  </div>
                </form>
              </section>
            )}
          </motion.section>
        )}
      </AnimatePresence>
    </div>
  );
}
