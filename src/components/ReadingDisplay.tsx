import React, { useState } from 'react';
import { ChevronDown, ChevronUp, ShieldAlert } from 'lucide-react';
import type {
  ReadingResponseMeta,
  TarotReadingStructured,
} from '../shared/types';
import { DeveloperIntelligencePanel } from './DeveloperIntelligencePanel';
import { PremiumReadingView } from './PremiumReadingView';

interface ReadingDisplayProps {
  structured: TarotReadingStructured;
  meta?: ReadingResponseMeta;
  compact?: boolean;
}

export function ReadingDisplay({
  structured,
  meta,
  compact = false,
}: ReadingDisplayProps) {
  const [showFacts, setShowFacts] = useState(false);

  const providerCaption = !meta
    ? null
    : meta.isMock
      ? 'Phản hồi mô phỏng (Mock Mode — 0 gọi API trả phí)'
      : meta.provider === 'deepseek_ckey'
        ? `DeepSeek API (${meta.model})`
        : `Gemini API đã xác thực (${meta.model})`;

  return (
    <div className="space-y-6">
      {/* Honest Provider & Validation Line — clean unboxed metadata */}
      {meta && providerCaption && (
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 border-b border-[#D9BD83]/15 pb-3 text-xs text-[#F4EFE6]/65">
          <span
            className={
              meta.isMock
                ? 'font-medium text-[#D9BD83]'
                : 'font-medium text-emerald-300'
            }
          >
            {providerCaption}
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">{meta.responseTimeMs} ms</span>
          {!meta.isMock && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {meta.inputTokens} in / {meta.outputTokens} out tokens
              </span>
            </>
          )}
          <span aria-hidden="true">·</span>
          <span>
            Kiểm chứng bài rút: {structured.usedCardIds.length} lá hợp lệ
          </span>
        </div>
      )}

      {/* Safety Caution Notice (Medical / Financial) if flagged */}
      {meta?.safetyFlag && meta.safetyFlag.level !== 'safe' && (
        <div className="rounded-xl border border-[#D9BD83]/35 bg-[#211332]/70 p-4 text-sm text-[#F4EFE6]/90">
          <div className="flex items-start gap-3">
            <ShieldAlert
              className="mt-0.5 h-4 w-4 shrink-0 text-[#D9BD83]"
              aria-hidden="true"
            />
            <p className="leading-relaxed">{meta.safetyFlag.guidanceVi}</p>
          </div>
        </div>
      )}

      {/* Single Source of Truth Premium Reading View 4.0 */}
      <PremiumReadingView structured={structured} compact={compact} />

      {/* Supporting Facts & Validation Disclosure */}
      {structured.supportingFacts.length > 0 && (
        <div className="border-t border-[#D9BD83]/12 pt-4">
          <button
            type="button"
            onClick={() => setShowFacts((prev) => !prev)}
            aria-expanded={showFacts}
            className="inline-flex items-center gap-2 text-xs font-medium text-[#D9BD83]/85 hover:text-[#D9BD83] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D9BD83]"
          >
            {showFacts ? (
              <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            Dữ kiện nền từ câu chuyện ({structured.supportingFacts.length})
          </button>

          {showFacts && (
            <ul className="mt-3 list-disc space-y-1.5 pl-4 text-xs leading-relaxed text-[#F4EFE6]/70">
              {structured.supportingFacts.map((fact, idx) => (
                <li key={idx}>{fact}</li>
              ))}
            </ul>
          )}

          {meta?.validation && meta.validation.issues.length > 0 && (
            <p className="mt-2 text-xs text-[#E3A982]">
              Lưu ý kiểm chứng: {meta.validation.issues.join(' ')}
            </p>
          )}
        </div>
      )}

      {/* Collapsible Developer Intelligence Panel */}
      <DeveloperIntelligencePanel meta={meta} />
    </div>
  );
}
