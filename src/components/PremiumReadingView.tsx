import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Compass,
  Info,
  MessageSquarePlus,
} from 'lucide-react';
import { TAROT_DECK_MAP } from '../shared/deck';
import {
  buildStructured4FromLegacy,
  parseMarkdownOrJsonToStructured4,
} from '../shared/readingResponse4';
import type {
  DrawnCard,
  StructuredReading4,
  TarotReadingStructured,
} from '../shared/types';
import { GoldenInsightCard } from './GoldenInsightCard';

interface PremiumReadingViewProps {
  structured?: TarotReadingStructured;
  fallbackText?: string;
  drawnCards?: DrawnCard[];
  question?: string;
  isLatestTurn?: boolean;
  busy?: boolean;
  onSelectFollowUp?: (suggestion: string) => void;
  compact?: boolean;
}

/**
 * PremiumReadingView 4.0 — Single Source of Truth reading display.
 * Renders ONLY the normalized StructuredReading4 model:
 * - Zero duplicate sections
 * - Zero raw JSON or broken `**` markdown
 * - Smart Bullet Points (`Keyword: concise explanation`)
 * - 1–3 GoldenInsightCard highlights
 * - Honest limitations & truncation disclosure
 * - 2–3 contextual interactive follow-up buttons
 */
export function PremiumReadingView({
  structured,
  fallbackText = '',
  drawnCards = [],
  question = '',
  isLatestTurn = false,
  busy = false,
  onSelectFollowUp,
  compact = false,
}: PremiumReadingViewProps) {
  const [showCardDetails, setShowCardDetails] = useState(false);

  const viewModel: StructuredReading4 | null = useMemo(() => {
    if (structured?.v4) {
      return structured.v4;
    }
    if (structured) {
      return buildStructured4FromLegacy({
        structured,
        drawnCards,
        question,
      });
    }
    if (fallbackText.trim()) {
      return parseMarkdownOrJsonToStructured4({
        rawContent: fallbackText,
        drawnCards,
        question,
      }).v4 ?? null;
    }
    return null;
  }, [structured, fallbackText, drawnCards, question]);

  if (!viewModel) return null;

  const hasCards = viewModel.cardInterpretations.length > 0;
  const hasFollowUps =
    isLatestTurn &&
    Boolean(onSelectFollowUp) &&
    viewModel.followUpSuggestions.length > 0;

  return (
    <div
      role="region"
      aria-label="Nội dung luận giải Tarot"
      className={`arcana-reading-v4 ${compact ? 'arcana-reading-v4--compact' : ''}`}
      data-testid="premium-reading-view"
    >
      {/* Honest truncation notice if finish_reason === 'length' or mid-sentence cut */}
      {viewModel.completeness && !viewModel.completeness.isComplete && (
        <div role="status" className="arcana-truncation-notice">
          <AlertTriangle className="arcana-truncation-icon" aria-hidden="true" />
          <p>
            {viewModel.completeness.warningVi ||
              'Phản hồi có dấu hiệu bị cắt ngắn trước khi hoàn tất. Bạn có thể hỏi tiếp để đào sâu phần còn thiếu.'}
          </p>
        </div>
      )}

      {/* Editorial Header + Direct Overview Lead */}
      <div className="arcana-reading-head">
        {viewModel.title && (
          <h3 className="arcana-reading-title">{viewModel.title}</h3>
        )}
        {viewModel.overview && (
          <p className="arcana-reading-overview">{viewModel.overview}</p>
        )}
      </div>

      {/* Adaptive Structured Sections with Smart Bullet Points */}
      {viewModel.sections.length > 0 && (
        <div className="arcana-reading-sections">
          {viewModel.sections.map((sec) => (
            <div key={sec.id} className="arcana-reading-section">
              <h4 className="arcana-section-heading">{sec.title}</h4>
              {sec.summary && (
                <p className="arcana-section-summary">{sec.summary}</p>
              )}
              {sec.items.length > 0 && (
                <ul className="arcana-smart-list">
                  {sec.items.map((item, idx) => (
                    <li key={idx} className="arcana-smart-item">
                      <span className="arcana-smart-dot" aria-hidden="true" />
                      <span className="arcana-smart-body">
                        {item.label ? (
                          <>
                            <strong className="arcana-smart-label">
                              {item.label}:
                            </strong>{' '}
                            {item.text}
                          </>
                        ) : (
                          item.text
                        )}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </div>
      )}

      {/* 1–3 Champagne Gold Key Insights (strictly deduplicated) */}
      {viewModel.goldenInsights.length > 0 && (
        <div className="arcana-golden-stack">
          {viewModel.goldenInsights.slice(0, 3).map((insight, idx) => (
            <GoldenInsightCard key={idx} insight={insight} index={idx} />
          ))}
        </div>
      )}

      {/* Optional Compact Per-Card Details Drawer (never duplicates names or orientations) */}
      {hasCards && (
        <div className="arcana-cards-disclosure">
          <button
            type="button"
            className="arcana-disclosure-trigger"
            onClick={() => setShowCardDetails((v) => !v)}
            aria-expanded={showCardDetails}
          >
            <Compass className="arcana-disclosure-icon" aria-hidden="true" />
            <span>
              Chi tiết từng lá trong trải bài ({viewModel.cardInterpretations.length})
            </span>
            {showCardDetails ? (
              <ChevronUp className="arcana-disclosure-chevron" aria-hidden="true" />
            ) : (
              <ChevronDown className="arcana-disclosure-chevron" aria-hidden="true" />
            )}
          </button>

          {showCardDetails && (
            <div className="arcana-card-grid">
              {viewModel.cardInterpretations.map((item) => {
                const def = TAROT_DECK_MAP[item.cardId];
                return (
                  <div
                    key={`${item.cardId}-${item.positionLabel}`}
                    className="arcana-card-row"
                  >
                    <div className="arcana-card-row-head">
                      <span className="arcana-card-name">{item.cardNameVi}</span>
                      <span className="arcana-card-meta">
                        {item.positionLabel} ·{' '}
                        {item.orientation === 'reversed' ? 'Ngược' : 'Xuôi'}
                      </span>
                    </div>
                    <p className="arcana-card-interp">{item.interpretation}</p>
                    {def?.symbolsVi?.length ? (
                      <p className="arcana-card-symbols">
                        Biểu tượng: {def.symbolsVi.slice(0, 4).join(' · ')}
                      </p>
                    ) : null}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Honest Spread Limitations (when question asks for details cards cannot determine) */}
      {viewModel.limitations.length > 0 && (
        <div className="arcana-limitations-box">
          <div className="arcana-limitations-head">
            <Info className="arcana-limitations-icon" aria-hidden="true" />
            <span>Giới hạn trung thực của trải bài</span>
          </div>
          <ul className="arcana-limitations-list">
            {viewModel.limitations.map((lim, idx) => (
              <li key={idx}>{lim}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Contextual Interactive Follow-up Suggestions (Conversation Intelligence §19) */}
      {hasFollowUps && onSelectFollowUp && (
        <div className="arcana-followup-strip">
          <div className="arcana-followup-head">
            <MessageSquarePlus className="arcana-followup-icon" aria-hidden="true" />
            <span>Gợi ý hỏi sâu hơn trên cùng trải bài</span>
          </div>
          <div className="arcana-followup-actions">
            {viewModel.followUpSuggestions.slice(0, 3).map((suggestion, idx) => (
              <button
                key={idx}
                type="button"
                className="arcana-followup-btn"
                disabled={busy}
                onClick={() => onSelectFollowUp(suggestion)}
              >
                {suggestion}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
