import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Cpu, ShieldCheck, ShieldAlert } from 'lucide-react';
import type { ReadingResponseMeta } from '../shared/types';

interface DeveloperIntelligencePanelProps {
  meta?: ReadingResponseMeta;
  defaultOpen?: boolean;
}

export function DeveloperIntelligencePanel({
  meta,
  defaultOpen = false,
}: DeveloperIntelligencePanelProps) {
  const [open, setOpen] = useState(defaultOpen);

  if (!meta?.hybrid) return null;

  const h = meta.hybrid;
  const g = meta.grounding;
  const wow = h.wowPipeline;
  const psy = h.psychologySummary;

  const armLabel =
    h.experimentArm === 'A_ai_only'
      ? 'A — AI_ONLY (Baseline)'
      : h.experimentArm === 'B_corpus_10k'
        ? 'B — AI + CORPUS 10K'
        : 'C — FULL HYBRID AI';

  return (
    <div className="border-t border-[#D9BD83]/15 pt-4">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="inline-flex items-center gap-2 text-xs font-medium text-[#D9BD83]/85 hover:text-[#D9BD83] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D9BD83]"
      >
        <Cpu className="h-3.5 w-3.5" aria-hidden="true" />
        <span>
          Bảng trí tuệ Hybrid (Developer) · {h.intelligenceMode.toUpperCase()} · {h.corpusStatus}
        </span>
        {open ? (
          <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
        ) : (
          <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
        )}
      </button>

      {open && (
        <div className="mt-3 rounded-xl border border-[#D9BD83]/20 bg-[#0A0712]/85 p-4 space-y-4 text-xs">
          {/* Primary Telemetry Grid */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="min-w-0">
              <p className="text-[11px] text-[#F4EFE6]/50">Model & Nhánh</p>
              <p className="mt-0.5 truncate font-mono text-[#F4EFE6]" title={h.model}>
                {h.model}
              </p>
              <p className="text-[11px] text-[#D9BD83]/85">{armLabel}</p>
            </div>
            <div>
              <p className="text-[11px] text-[#F4EFE6]/50">Chế độ & Pipeline</p>
              <p className="mt-0.5 font-mono text-[#F4EFE6]">
                {h.intelligenceMode === 'hybrid_ai' ? 'HYBRID_AI' : 'AI_ONLY'} ·{' '}
                {h.hybridDepth.toUpperCase()}
              </p>
              <p className="text-[11px] text-[#F4EFE6]/55">
                NLP: {h.contextSummary.extractionSource} · {h.apiCallsCount} API calls
              </p>
            </div>
            <div>
              <p className="text-[11px] text-[#F4EFE6]/50">Trạng thái Corpus 10K</p>
              <p
                className={`mt-0.5 font-mono font-medium ${
                  h.corpusStatus === 'CORPUS_READY' ? 'text-emerald-300' : 'text-[#D9BD83]'
                }`}
              >
                {h.corpusStatus}
              </p>
              <p className="font-mono text-[11px] text-[#F4EFE6]/60 tabular-nums">
                {h.totalImportedEntries.toLocaleString('vi-VN')} / 10.000 mục
              </p>
            </div>
            <div>
              <p className="text-[11px] text-[#F4EFE6]/50">Grounding Validator 2.0</p>
              <p
                className={`mt-0.5 inline-flex items-center gap-1 font-mono font-medium ${
                  h.groundingPassed ? 'text-emerald-300' : 'text-rose-300'
                }`}
              >
                {h.groundingPassed ? (
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {h.groundingPassed ? 'PASSED' : 'FAILED'}
              </p>
              <p className="text-[11px] text-[#F4EFE6]/55">
                Chi phí ước tính: {h.estimatedCostUsd}
              </p>
            </div>
          </div>

          {/* Retrieval Funnel (Candidates -> Eligible -> Compressed -> Used), Tokens & Latency Row */}
          <div className="grid grid-cols-2 gap-3 border-t border-[#D9BD83]/12 pt-3 sm:grid-cols-4">
            <div>
              <p className="text-[11px] text-[#F4EFE6]/50">Phễu truy xuất Corpus</p>
              <p className="mt-0.5 font-mono text-[#F4EFE6] tabular-nums">
                {h.candidateCount ?? 0} ứng viên → {h.eligibleCount ?? h.retrievedCount} hợp lệ →{' '}
                {h.compressedCount} nén ({h.retrievalTimeMs} ms)
              </p>
            </div>
            <div>
              <p className="text-[11px] text-[#F4EFE6]/50">Token Usage (In / Out)</p>
              <p className="mt-0.5 font-mono text-[#F4EFE6] tabular-nums">
                {h.inputTokens} / {h.outputTokens}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-[#F4EFE6]/50">Độ trễ API & Context</p>
              <p className="mt-0.5 font-mono text-[#F4EFE6] tabular-nums">
                {h.apiLatencyMs} ms · ~{h.contextTokensEstimated} ctx tok
              </p>
            </div>
            <div>
              <p className="text-[11px] text-[#F4EFE6]/50">Knowledge Graph</p>
              <p className="mt-0.5 font-mono text-[#F4EFE6] tabular-nums">
                {h.graphSummary.edgeCount} cạnh ·{' '}
                {h.graphSummary.hasTension ? 'Có giằng co' : 'Đồng thuận'}
              </p>
            </div>
          </div>

          {/* 6-Stage WOW Insight Pipeline & Signature Funnel */}
          <div className="grid gap-3 border-t border-[#D9BD83]/12 pt-3 sm:grid-cols-3">
            <div>
              <p className="text-[11px] text-[#F4EFE6]/50">
                Corpus IDs thực dùng ({h.usedCorpusIds.length})
              </p>
              <p className="mt-0.5 font-mono text-[11px] text-[#F4EFE6]/80 break-words">
                {h.usedCorpusIds.length > 0 ? h.usedCorpusIds.join(', ') : 'Không có (0)'}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-[#F4EFE6]/50">
                Signature Insight (Ứng viên / Hợp lệ / Chọn / Dùng)
              </p>
              <p className="mt-0.5 font-mono text-[11px] text-[#F4EFE6]/80 tabular-nums">
                {h.signatureInsightRetrievedIds.length} / {h.signatureInsightEligibleCount ?? 0} /{' '}
                {h.signatureInsightSelectedId ?? '—'} / {h.signatureInsightUsedId ?? '—'}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-[#F4EFE6]/50">
                WOW Pipeline 6 bước (Index → Ứng viên → Ngữ cảnh → Counter-Ev → Chọn → Dùng)
              </p>
              {wow ? (
                <p className="mt-0.5 font-mono text-[11px] text-[#D9BD83] tabular-nums">
                  {wow.indexedPatternsCount} → {wow.candidateCount} → {wow.eligibleAfterContextCount}{' '}
                  → {wow.eligibleAfterCounterEvidenceCount} → {wow.selectedId ?? '—'} →{' '}
                  {wow.usedInFinalResponseId ?? '—'}
                </p>
              ) : (
                <p className="mt-0.5 font-mono text-[11px] text-[#F4EFE6]/80">
                  {h.wowPatternRetrievedIds.length} / {h.wowPatternSelectedId ?? '—'} /{' '}
                  {h.wowPatternUsedId ?? '—'}
                </p>
              )}
            </div>
          </div>

          {wow && wow.blockedReasonsSample.length > 0 && (
            <div className="rounded-lg border border-[#D9BD83]/15 bg-[#150D22]/70 px-3 py-2 space-y-1">
              <p className="text-[11px] font-medium text-[#D9BD83]">
                Lý do WOW Hard-Gating / Counter-Evidence chặn mẫu không đủ điều kiện:
              </p>
              <ul className="space-y-0.5 font-mono text-[10px] text-[#F4EFE6]/70">
                {wow.blockedReasonsSample.slice(0, 4).map((reason, idx) => (
                  <li key={idx}>• {reason}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Active Neon Psychology Subsystems & Emotional Granularity Pipeline */}
          {psy && (
            <div className="border-t border-[#D9BD83]/12 pt-3 space-y-2">
              <p className="text-[11px] text-[#F4EFE6]/50">
                Phân hệ Tâm lý & Suy luận Corpus trong lượt này (tách biệt Indexed vs Eligible vs Selected vs Used)
              </p>
              <div className="flex flex-wrap gap-x-4 gap-y-1 font-mono text-[11px] text-[#F4EFE6]/80 tabular-nums">
                <span>Indexed rules: {psy.indexedRulesCount ?? '—'}</span>
                <span className="text-[#D9BD83]">Eligible rules: {psy.eligibleRulesCount ?? 0}</span>
                <span className="text-emerald-300">
                  Selected rules: {psy.selectedRulesCount ?? psy.rulesRetrievedIds.length}
                </span>
                <span>
                  Rule IDs: {psy.rulesRetrievedIds.length > 0 ? psy.rulesRetrievedIds.join(', ') : '0'}
                </span>
                <span>
                  Resonance: {psy.mechanismsMatched.length > 0 ? psy.mechanismsMatched.join(', ') : '0'}
                </span>
                <span>Cảm xúc: {psy.emotionalExpressionsCount}</span>
                <span>
                  Biểu tượng lá rút:{' '}
                  {psy.symbolicCardsMatched.length > 0 ? psy.symbolicCardsMatched.join(', ') : '0'}
                </span>
                <span>
                  Suy luận: {psy.reasoningRulesMatched.length > 0 ? psy.reasoningRulesMatched.join(', ') : '0'}
                </span>
                {psy.narrativeStrategyUsed && <span>Kể chuyện: {psy.narrativeStrategyUsed}</span>}
                {psy.relationshipStateMatched && <span>Quan hệ: {psy.relationshipStateMatched}</span>}
              </div>

              {psy.emotionalGranularity && (
                <div className="rounded-lg border border-[#D9BD83]/15 bg-[#150D22]/70 px-3 py-2 space-y-1">
                  <p className="font-mono text-[11px] text-[#D9BD83] tabular-nums">
                    Emotional Granularity: Indexed {psy.emotionalGranularity.indexedCount} → Candidates{' '}
                    {psy.emotionalGranularity.candidateIds.length} → Eligible{' '}
                    {psy.emotionalGranularity.eligibleIds.length} → Selected{' '}
                    {psy.emotionalGranularity.selected.length > 0
                      ? psy.emotionalGranularity.selected.map((s) => s.id).join(', ')
                      : '0'}{' '}
                    → Used in final:{' '}
                    {psy.emotionalGranularity.usedInFinalResponseIds.length > 0
                      ? psy.emotionalGranularity.usedInFinalResponseIds.join(', ')
                      : '0'}
                  </p>
                  {psy.emotionalGranularity.blocked.length > 0 && (
                    <ul className="space-y-0.5 font-mono text-[10px] text-[#F4EFE6]/70">
                      {psy.emotionalGranularity.blocked.slice(0, 4).map((b, idx) => (
                        <li key={`${b.id}-${idx}`}>
                          • Chặn {b.id}: {b.reason}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Context & Provenance Breakdown */}
          <div className="grid gap-3 border-t border-[#D9BD83]/12 pt-3 sm:grid-cols-2">
            <div className="space-y-1">
              <p className="text-[11px] text-[#F4EFE6]/50">Ngữ cảnh đã bóc tách</p>
              <p className="text-[#F4EFE6]/80">
                Chủ đề: <span className="font-mono text-[#D9BD83]">{h.contextSummary.topic}</span> ·
                Ý định: <span className="font-mono text-[#D9BD83]">{h.contextSummary.intent}</span>
              </p>
              <p className="text-[#F4EFE6]/65 tabular-nums">
                Dữ kiện xác nhận: {h.contextSummary.confirmedFactsCount} · Phủ định:{' '}
                {h.contextSummary.negatedEventsCount} · Đính chính:{' '}
                {h.contextSummary.correctionsCount}
                {h.contextSummary.timelineMarkers.length > 0
                  ? ` · Mốc thời gian: ${h.contextSummary.timelineMarkers.join(', ')}`
                  : ''}
              </p>
              {h.psychologicalPrinciples.length > 0 && (
                <p className="text-[#F4EFE6]/60">
                  Khung tâm lý: {h.psychologicalPrinciples.join(' · ')}
                </p>
              )}
            </div>

            {g && (
              <div className="space-y-1">
                <p className="text-[11px] text-[#F4EFE6]/50">
                  Phân loại nguồn câu (Grounding Provenance)
                </p>
                <p className="font-mono text-[11px] text-[#F4EFE6]/80 tabular-nums">
                  fact:{g.provenanceCounts.fact} · tarot_symbol:{g.provenanceCounts.tarot_symbol} ·
                  psychology:{g.provenanceCounts.psychology} · advice:{g.provenanceCounts.advice} ·
                  hypothesis:{g.provenanceCounts.hypothesis} · unknown:{g.provenanceCounts.unknown}
                </p>
                {g.ungroundedClaims.length > 0 && (
                  <ul className="mt-1 space-y-1 text-[11px] text-rose-300">
                    {g.ungroundedClaims.map((claim, idx) => (
                      <li key={idx}>• {claim}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>

          {/* Intelligence 4.0 Telemetry Block (§21) */}
          {meta.v4Telemetry && (
            <div className="space-y-2.5 border-t border-[#D9BD83]/15 pt-3">
              <p className="text-[11px] font-medium uppercase tracking-wider text-[#D9BD83]">
                Intelligence 4.0 Telemetry & Tự đánh giá chất lượng
              </p>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div>
                  <p className="text-[11px] text-[#F4EFE6]/50">Prompt & Dataset</p>
                  <p className="mt-0.5 font-mono text-[11px] text-[#F4EFE6]">
                    {meta.v4Telemetry.promptVersion}
                  </p>
                  <p className="font-mono text-[10px] text-[#F4EFE6]/55">
                    {meta.v4Telemetry.datasetVersion}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-[#F4EFE6]/50">Ý định & Tâm lý 4.0</p>
                  <p className="mt-0.5 font-mono text-[11px] text-[#D9BD83]">
                    {meta.v4Telemetry.primaryIntent}
                  </p>
                  <p className="text-[10px] text-[#F4EFE6]/60">
                    Calib: {meta.v4Telemetry.psychologyCalibration}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-[#F4EFE6]/50">Hoàn chỉnh & Sạch lỗi</p>
                  <p className="mt-0.5 font-mono text-[11px] text-[#F4EFE6] tabular-nums">
                    {meta.v4Telemetry.completeness.isComplete ? 'Trọn vẹn' : 'Cắt ngắn'} ·{' '}
                    {meta.v4Telemetry.markdownValid ? 'MD OK' : 'MD Warn'}
                  </p>
                  <p className="text-[10px] text-[#F4EFE6]/60 tabular-nums">
                    Đã lọc trùng: {meta.v4Telemetry.duplicateRemovedCount} · Few-shot:{' '}
                    {meta.v4Telemetry.selectedFewShotIds.length > 0
                      ? meta.v4Telemetry.selectedFewShotIds.join(', ')
                      : '0'}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-[#F4EFE6]/50">Điểm tự đánh giá (100)</p>
                  {meta.v4Telemetry.qualityEvaluation ? (
                    <>
                      <p className="mt-0.5 font-mono text-sm font-semibold text-[#D9BD83] tabular-nums">
                        {meta.v4Telemetry.qualityEvaluation.totalScore} / 100
                      </p>
                      <p className="text-[10px] text-[#F4EFE6]/55 tabular-nums">
                        Tự động: {meta.v4Telemetry.qualityEvaluation.autoMeasuredScore}/
                        {meta.v4Telemetry.qualityEvaluation.autoMeasuredMax}
                      </p>
                    </>
                  ) : (
                    <p className="mt-0.5 font-mono text-[#F4EFE6]/60">—</p>
                  )}
                </div>
              </div>

              {/* 8-Bucket Retrieval Breakdown */}
              <div className="font-mono text-[10px] text-[#F4EFE6]/65 tabular-nums">
                8 nhóm truy xuất:{' '}
                {Object.entries(meta.v4Telemetry.retrievalBuckets)
                  .map(([k, v]) => `${k.slice(0, 1)}:${v}`)
                  .join(' · ')}
              </div>

              {meta.v4Telemetry.qualityEvaluation &&
                meta.v4Telemetry.qualityEvaluation.failureLabels.length > 0 && (
                  <p className="text-[11px] text-amber-300">
                    Nhãn lỗi cần chú ý:{' '}
                    {meta.v4Telemetry.qualityEvaluation.failureLabels.join(', ')}
                  </p>
                )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

