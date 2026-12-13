import React, { useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Database,
  Download,
  FlaskConical,
  GitCompareArrows,
  Loader2,
  MessageSquarePlus,
  Play,
  Sparkles,
} from 'lucide-react';
import {
  requestABCBenchmark,
  requestFollowUpReading,
  requestTarotReading,
} from '../lib/apiClient';
import {
  BENCHMARK_CATEGORIES,
  BENCHMARK_SCENARIOS,
  QUICK_FIVE_SCENARIO_IDS,
} from '../shared/benchmarkScenarios';
import { TAROT_DECK } from '../shared/deck';
import { STYLE_DESCRIPTIONS_VI } from '../shared/prompts';
import { getSpreadConfig } from '../shared/spreads';
import { buildFixedDrawnCards } from '../shared/tarotEngine';
import type {
  ABCTestComparisonResult,
  AIProviderMode,
  BenchmarkScenario,
  CardOrientation,
  ConnectionTelemetry,
  ConversationTurn,
  CorpusImportReport,
  ExperimentArm,
  FixedCardSpec,
  HybridDepth,
  IntelligenceMode,
  ModelOption,
  ReadingResponseMeta,
  ReadingStyle,
  TarotReadingStructured,
} from '../shared/types';
import { AdminEconomyPanel } from './AdminEconomyPanel';
import { CorpusStatusPanel } from './CorpusStatusPanel';
import { DeveloperIntelligencePanel } from './DeveloperIntelligencePanel';
import { ReadingDisplay } from './ReadingDisplay';
import { TrainingLabPanel } from './TrainingLabPanel';

interface DeveloperLabProps {
  provider: AIProviderMode;
  model: string;
  intelligenceMode: IntelligenceMode;
  hybridDepth: HybridDepth;
  corpusReport: CorpusImportReport | null;
  availableModels: ModelOption[];
  geminiConsentGranted: boolean;
  onSelectProvider: (mode: AIProviderMode) => void;
  onSelectModel: (modelId: string) => void;
  onSelectIntelligenceMode: (mode: IntelligenceMode) => void;
  onSelectHybridDepth: (depth: HybridDepth) => void;
  onCorpusReportUpdate: (report: CorpusImportReport) => void;
  onRequireGeminiConsent: () => void;
  onTelemetryUpdate: (telemetry: ConnectionTelemetry) => void;
}

type LabTab = 'single' | 'abc' | 'corpus' | 'training' | 'economy';

interface BenchmarkRunResult {
  scenarioId: string;
  scenarioTitle: string;
  category: string;
  question: string;
  spreadType: string;
  fixedCards: FixedCardSpec[];
  structured: TarotReadingStructured;
  meta: ReadingResponseMeta;
  followUp?: {
    prompt: string;
    structured: TarotReadingStructured;
    meta: ReadingResponseMeta;
  };
  executedAt: string;
}

export function DeveloperLab({
  provider,
  model,
  intelligenceMode,
  hybridDepth,
  corpusReport,
  availableModels,
  geminiConsentGranted,
  onSelectProvider,
  onSelectModel,
  onSelectIntelligenceMode,
  onSelectHybridDepth,
  onCorpusReportUpdate,
  onRequireGeminiConsent,
  onTelemetryUpdate,
}: DeveloperLabProps) {
  const [labTab, setLabTab] = useState<LabTab>('single');
  const [categoryFilter, setCategoryFilter] = useState<string>('Tất cả');
  const [selectedScenarioId, setSelectedScenarioId] = useState<string>(
    BENCHMARK_SCENARIOS[0].id
  );
  const [style, setStyle] = useState<ReadingStyle>(BENCHMARK_SCENARIOS[0].defaultStyle);
  const [experimentArm, setExperimentArm] = useState<ExperimentArm>(
    intelligenceMode === 'hybrid_ai' ? 'C_full_hybrid' : 'A_ai_only'
  );
  const [fixedCards, setFixedCards] = useState<FixedCardSpec[]>(
    BENCHMARK_SCENARIOS[0].fixedCards
  );
  const [customFollowUp, setCustomFollowUp] = useState<string>(
    BENCHMARK_SCENARIOS[0].followUpPrompt ?? ''
  );

  const [isRunning, setIsRunning] = useState(false);
  const [isRunningFollowUp, setIsRunningFollowUp] = useState(false);
  const [isRunningABC, setIsRunningABC] = useState(false);
  const [runError, setRunError] = useState<string | null>(null);
  const [runResult, setRunResult] = useState<BenchmarkRunResult | null>(null);
  const [abcResult, setAbcResult] = useState<ABCTestComparisonResult | null>(null);
  const [copied, setCopied] = useState(false);
  const activeAbortRef = useRef<AbortController | null>(null);

  const devCount = useMemo(
    () => BENCHMARK_SCENARIOS.filter((s) => !s.isHoldout).length,
    []
  );
  const holdoutCount = useMemo(
    () => BENCHMARK_SCENARIOS.filter((s) => s.isHoldout).length,
    []
  );

  const filteredScenarios = useMemo(() => {
    if (categoryFilter === 'Tất cả') return BENCHMARK_SCENARIOS;
    return BENCHMARK_SCENARIOS.filter((s) => s.category === categoryFilter);
  }, [categoryFilter]);

  const activeScenario: BenchmarkScenario = useMemo(() => {
    return (
      BENCHMARK_SCENARIOS.find((s) => s.id === selectedScenarioId) ??
      BENCHMARK_SCENARIOS[0]
    );
  }, [selectedScenarioId]);

  const spreadConfig = getSpreadConfig(activeScenario.spreadType);

  const handleChooseScenario = (scenario: BenchmarkScenario) => {
    setSelectedScenarioId(scenario.id);
    setStyle(scenario.defaultStyle);
    setFixedCards(scenario.fixedCards.map((c) => ({ ...c })));
    setCustomFollowUp(scenario.followUpPrompt ?? '');
    setRunError(null);
    setRunResult(null);
  };

  const handleIntelligenceModeChange = (mode: IntelligenceMode) => {
    onSelectIntelligenceMode(mode);
    setExperimentArm(mode === 'ai_only' ? 'A_ai_only' : 'C_full_hybrid');
  };

  const handleArmChange = (arm: ExperimentArm) => {
    setExperimentArm(arm);
    onSelectIntelligenceMode(arm === 'A_ai_only' ? 'ai_only' : 'hybrid_ai');
  };

  const handleRunTest = async () => {
    if (provider === 'gemini' && !geminiConsentGranted) {
      onRequireGeminiConsent();
      return;
    }

    const fixedCheck = buildFixedDrawnCards(fixedCards, activeScenario.spreadType, true);
    if (!fixedCheck.ok) {
      setRunError(fixedCheck.error);
      return;
    }

    activeAbortRef.current?.abort();
    const controller = new AbortController();
    activeAbortRef.current = controller;

    setIsRunning(true);
    setRunError(null);

    try {
      const res = await requestTarotReading(
        {
          question: activeScenario.question,
          spreadType: activeScenario.spreadType,
          drawnCards: fixedCheck.drawnCards,
          style,
          provider,
          model,
          intelligenceMode,
          hybridDepth,
          experimentArm,
          retrievalMode: experimentArm === 'A_ai_only' ? 'ai_only' : 'hybrid_rag',
        },
        controller.signal
      );

      if (res.telemetry) onTelemetryUpdate(res.telemetry);

      if (res.blockedBySafety && res.safety) {
        setRunError(`Bị chặn bởi bộ lọc an toàn: ${res.safety.guidanceVi}`);
        return;
      }

      if (res.structured && res.meta) {
        setRunResult({
          scenarioId: activeScenario.id,
          scenarioTitle: activeScenario.title,
          category: activeScenario.category,
          question: activeScenario.question,
          spreadType: activeScenario.spreadType,
          fixedCards: fixedCards.map((c) => ({ ...c })),
          structured: res.structured,
          meta: res.meta,
          executedAt: new Date().toISOString(),
        });
      }
    } catch (err) {
      const e = err as Error & { telemetry?: ConnectionTelemetry };
      if (e.telemetry) onTelemetryUpdate(e.telemetry);
      setRunError(e.message || 'Kiểm thử thất bại.');
    } finally {
      setIsRunning(false);
    }
  };

  const handleRunABCComparison = async () => {
    if (provider === 'gemini' && !geminiConsentGranted) {
      onRequireGeminiConsent();
      return;
    }

    const fixedCheck = buildFixedDrawnCards(fixedCards, activeScenario.spreadType, true);
    if (!fixedCheck.ok) {
      setRunError(fixedCheck.error);
      return;
    }

    activeAbortRef.current?.abort();
    const controller = new AbortController();
    activeAbortRef.current = controller;

    setIsRunningABC(true);
    setRunError(null);

    try {
      const res = await requestABCBenchmark(
        {
          scenarioId: activeScenario.id,
          question: activeScenario.question,
          spreadType: activeScenario.spreadType,
          drawnCards: fixedCheck.drawnCards,
          style,
          provider,
          model,
          hybridDepth,
        },
        controller.signal
      );

      if (res.telemetry) onTelemetryUpdate(res.telemetry);

      if (res.blockedBySafety && res.safety) {
        setRunError(`Bị chặn bởi bộ lọc an toàn: ${res.safety.guidanceVi}`);
        return;
      }

      if (res.comparison) {
        setAbcResult(res.comparison);
      }
    } catch (err) {
      const e = err as Error & { telemetry?: ConnectionTelemetry };
      if (e.telemetry) onTelemetryUpdate(e.telemetry);
      setRunError(e.message || 'Chạy đối chứng A/B/C thất bại.');
    } finally {
      setIsRunningABC(false);
    }
  };

  const handleRunFollowUpTurn = async () => {
    if (!runResult || customFollowUp.trim().length < 2) return;
    if (provider === 'gemini' && !geminiConsentGranted) {
      onRequireGeminiConsent();
      return;
    }

    const fixedCheck = buildFixedDrawnCards(runResult.fixedCards, activeScenario.spreadType, true);
    if (!fixedCheck.ok) {
      setRunError(fixedCheck.error);
      return;
    }

    setIsRunningFollowUp(true);
    setRunError(null);

    const history: ConversationTurn[] = [
      {
        id: 'bench-u1',
        role: 'user',
        content: runResult.question,
        timestamp: runResult.executedAt,
      },
      {
        id: 'bench-r1',
        role: 'reader',
        content: runResult.structured.directAnswer,
        structured: runResult.structured,
        meta: runResult.meta,
        timestamp: runResult.executedAt,
      },
    ];

    try {
      const res = await requestFollowUpReading({
        originalQuestion: runResult.question,
        spreadType: activeScenario.spreadType,
        drawnCards: fixedCheck.drawnCards,
        history,
        followUpMessage: customFollowUp.trim(),
        style,
        provider,
        model,
        intelligenceMode,
        hybridDepth,
        experimentArm,
        retrievalMode: experimentArm === 'A_ai_only' ? 'ai_only' : 'hybrid_rag',
      });

      if (res.telemetry) onTelemetryUpdate(res.telemetry);

      if (res.structured && res.meta) {
        setRunResult((prev) =>
          prev
            ? {
                ...prev,
                followUp: {
                  prompt: customFollowUp.trim(),
                  structured: res.structured!,
                  meta: res.meta!,
                },
              }
            : null
        );
      }
    } catch (err) {
      const e = err as Error & { telemetry?: ConnectionTelemetry };
      if (e.telemetry) onTelemetryUpdate(e.telemetry);
      setRunError(e.message || 'Không thể chạy lượt hội thoại tiếp nối.');
    } finally {
      setIsRunningFollowUp(false);
    }
  };

  const buildExportText = (res: BenchmarkRunResult): string => {
    const lines = [
      `ARCANA MINI V2.0 — BENCHMARK RESULT`,
      `Tình huống: [${res.scenarioId}] ${res.scenarioTitle} (${res.category})`,
      `Provider: ${res.meta.provider.toUpperCase()} · Model: ${res.meta.model} · Arm: ${res.meta.experimentArm ?? 'A_ai_only'} · Style: ${res.meta.style.toUpperCase()}`,
      `Corpus Status: ${res.meta.hybrid?.corpusStatus ?? 'CORPUS_NOT_AVAILABLE'} (${res.meta.hybrid?.totalImportedEntries ?? 0} entries)`,
      `Token Usage: ${res.meta.inputTokens} in / ${res.meta.outputTokens} out · Latency: ${res.meta.responseTimeMs} ms`,
      `Grounding Validator 2.0: ${res.meta.grounding?.passed ? 'PASSED' : 'FAILED'}`,
      `Câu hỏi: ${res.question}`,
      ``,
      `--- TRỌNG TÂM ---`,
      res.structured.directAnswer,
      ``,
      `--- LỜI GIẢI ---`,
      res.structured.reading,
      ``,
      `--- GÓC NHÌN TÂM LÝ ---`,
      res.structured.psychologicalInsight,
      ``,
      `--- HƯỚNG ỨNG XỬ ---`,
      res.structured.practicalGuidance,
    ];
    if (res.structured.signatureInsight) {
      lines.push('', `--- SIGNATURE INSIGHT ---`, res.structured.signatureInsight);
    }
    if (res.followUp) {
      lines.push(
        '',
        `=== LƯỢT TIẾP NỐI ===`,
        `Tin nhắn: ${res.followUp.prompt}`,
        res.followUp.structured.directAnswer,
        res.followUp.structured.reading
      );
    }
    return lines.join('\n');
  };

  const handleCopyResult = async () => {
    if (!runResult) return;
    try {
      await navigator.clipboard.writeText(buildExportText(runResult));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setRunError('Trình duyệt không cho phép sao chép tự động; hãy dùng nút Xuất JSON.');
    }
  };

  const handleExportJson = (data: unknown, filename: string) => {
    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const corpusStatusLabel = corpusReport?.status ?? 'CORPUS_NOT_AVAILABLE';

  return (
    <div className="mx-auto max-w-6xl space-y-7 px-4 py-8 sm:px-6 sm:py-10">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#D9BD83]/15 pb-5">
        <div className="space-y-1.5">
          <p className="text-xs tracking-[0.18em] text-[#D9BD83]/85">
            HYBRID INTELLIGENCE LAB V2.0 · {devCount} DEV + {holdoutCount} HOLDOUT SCENARIOS
          </p>
          <h1 className="font-serif text-3xl font-semibold text-[#F4EFE6] sm:text-4xl">
            Developer Lab — Hybrid AI & Kiểm thử A/B/C
          </h1>
          <p className="max-w-3xl text-sm text-[#F4EFE6]/65">
            Chuyển đổi giữa AI ONLY (đối chứng V1.0) và HYBRID AI (Corpus 10K + Knowledge Graph + Tâm lý 2.0 + Grounding Validator 2.0), chạy kiểm thử đối chứng A/B/C trên cùng model & bộ bài cố định.
          </p>
        </div>

        <div className="text-right text-xs">
          <p className="text-[#F4EFE6]/55">Trạng thái Corpus 10K</p>
          <p
            className={`font-mono font-semibold ${
              corpusStatusLabel === 'CORPUS_READY' ? 'text-emerald-300' : 'text-[#D9BD83]'
            }`}
          >
            {corpusStatusLabel} ({corpusReport?.loadedCoreEntries ?? 0}/10.000)
          </p>
        </div>
      </div>

      {/* Sub-Navigation Tabs inside Developer Lab */}
      <div className="flex flex-wrap items-center gap-2 border-b border-[#D9BD83]/12 pb-3" role="tablist" aria-label="Phân khu Developer Lab">
        <button
          type="button"
          role="tab"
          aria-selected={labTab === 'single'}
          onClick={() => setLabTab('single')}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-medium transition-colors ${
            labTab === 'single'
              ? 'border border-[#D9BD83]/70 bg-[#211332] text-[#D9BD83]'
              : 'border border-transparent text-[#F4EFE6]/70 hover:text-[#F4EFE6]'
          }`}
        >
          <FlaskConical className="h-3.5 w-3.5" aria-hidden="true" />
          Kiểm thử từng tình huống
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={labTab === 'abc'}
          onClick={() => setLabTab('abc')}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-medium transition-colors ${
            labTab === 'abc'
              ? 'border border-[#D9BD83]/70 bg-[#211332] text-[#D9BD83]'
              : 'border border-transparent text-[#F4EFE6]/70 hover:text-[#F4EFE6]'
          }`}
        >
          <GitCompareArrows className="h-3.5 w-3.5" aria-hidden="true" />
          Đối chứng A / B / C
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={labTab === 'corpus'}
          onClick={() => setLabTab('corpus')}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-medium transition-colors ${
            labTab === 'corpus'
              ? 'border border-[#D9BD83]/70 bg-[#211332] text-[#D9BD83]'
              : 'border border-transparent text-[#F4EFE6]/70 hover:text-[#F4EFE6]'
          }`}
        >
          <Database className="h-3.5 w-3.5" aria-hidden="true" />
          Corpus 10K & Báo cáo ({corpusStatusLabel === 'CORPUS_READY' ? 'READY' : 'NOT AVAILABLE'})
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={labTab === 'training'}
          onClick={() => setLabTab('training')}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-medium transition-colors ${
            labTab === 'training'
              ? 'border border-[#D9BD83]/70 bg-[#211332] text-[#D9BD83]'
              : 'border border-transparent text-[#F4EFE6]/70 hover:text-[#F4EFE6]'
          }`}
        >
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          Training Lab V5 (1.200 mẫu)
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={labTab === 'economy'}
          onClick={() => setLabTab('economy')}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-medium transition-colors ${
            labTab === 'economy'
              ? 'border border-[#D9BD83]/70 bg-[#211332] text-[#D9BD83]'
              : 'border border-transparent text-[#F4EFE6]/70 hover:text-[#F4EFE6]'
          }`}
        >
          <Database className="h-3.5 w-3.5" aria-hidden="true" />
          Kinh tế &amp; Chi phí AI
        </button>
      </div>

      {/* TAB 3: CORPUS 10K IMPORT & AUDIT */}
      {labTab === 'corpus' && (
        <CorpusStatusPanel
          initialReport={corpusReport}
          onReportUpdated={onCorpusReportUpdate}
        />
      )}

      {/* TAB 4: TRAINING LAB V5 */}
      {labTab === 'training' && <TrainingLabPanel />}

      {/* TAB 5: ADMIN REVENUE & COST CONTROL */}
      {labTab === 'economy' && <AdminEconomyPanel />}

      {/* TAB 1 & TAB 2: SCENARIO RUNNER OR CONTROLLED A/B/C */}
      {labTab !== 'corpus' && labTab !== 'training' && labTab !== 'economy' && (
        <>
          {/* Category filter bar */}
          <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Nhóm tình huống kiểm thử">
            {BENCHMARK_CATEGORIES.map((cat) => {
              const active = categoryFilter === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setCategoryFilter(cat)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                    active
                      ? 'border border-[#D9BD83]/60 bg-[#211332] text-[#D9BD83]'
                      : 'border border-transparent text-[#F4EFE6]/65 hover:text-[#F4EFE6]'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>

          <div className="grid gap-6 lg:grid-cols-[330px_1fr]">
            {/* Left column: Scenarios list (24 Dev + 6 Holdout) */}
            <aside className="min-w-0 space-y-2.5 lg:max-h-[820px] lg:overflow-y-auto lg:pr-1">
              {labTab === 'abc' && (
                <div className="rounded-xl border border-[#D9BD83]/20 bg-[#150D22]/70 p-3 space-y-2">
                  <p className="text-[11px] font-medium text-[#D9BD83]">
                    Bộ 5 tình huống nhanh cho đối chứng A/B/C:
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {QUICK_FIVE_SCENARIO_IDS.map((id) => {
                      const sc = BENCHMARK_SCENARIOS.find((x) => x.id === id);
                      if (!sc) return null;
                      const isCurr = activeScenario.id === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => handleChooseScenario(sc)}
                          className={`rounded-md border px-2 py-1 font-mono text-[11px] transition-colors ${
                            isCurr
                              ? 'border-[#D9BD83] bg-[#211332] text-[#D9BD83]'
                              : 'border-[#D9BD83]/20 bg-[#0A0712] text-[#F4EFE6]/75 hover:border-[#D9BD83]/50'
                          }`}
                        >
                          {id}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <p className="text-xs text-[#F4EFE6]/55">
                Hiển thị {filteredScenarios.length} tình huống
              </p>
              {filteredScenarios.map((scenario) => {
                const active = scenario.id === activeScenario.id;
                return (
                  <button
                    key={scenario.id}
                    type="button"
                    onClick={() => handleChooseScenario(scenario)}
                    className={`w-full rounded-xl border p-3.5 text-left transition-colors ${
                      active
                        ? 'border-[#D9BD83] bg-[#211332]/90'
                        : 'border-[#D9BD83]/15 bg-[#150D22]/65 hover:border-[#D9BD83]/45'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px] text-[#D9BD83]/85">
                      <span className="font-mono">{scenario.id}</span>
                      <span>{scenario.category}</span>
                    </div>
                    <p className="mt-1 text-sm font-medium text-[#F4EFE6]">
                      {scenario.title}
                    </p>
                    <p className="mt-1 line-clamp-2 text-xs text-[#F4EFE6]/60">
                      {scenario.description}
                    </p>
                  </button>
                );
              })}
            </aside>

            {/* Right column */}
            <div className="min-w-0 space-y-6">
              <div className="rounded-2xl border border-[#D9BD83]/22 bg-[#150D22]/85 p-5 sm:p-6 space-y-5">
                <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#D9BD83]/15 pb-3">
                  <div>
                    <p className="text-xs text-[#D9BD83]">
                      {activeScenario.id} · {activeScenario.category} · {spreadConfig.nameVi} ({spreadConfig.cardCount} lá)
                      {activeScenario.isHoldout ? ' · HOLDOUT' : ''}
                    </p>
                    <h2 className="mt-1 font-serif text-2xl font-semibold text-[#F4EFE6]">
                      {activeScenario.title}
                    </h2>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <p className="text-xs font-medium text-[#D9BD83]/85">Câu hỏi giả lập</p>
                  <p className="rounded-xl border border-[#D9BD83]/15 bg-[#0A0712]/70 p-3.5 text-sm leading-relaxed text-[#F4EFE6]/90">
                    {activeScenario.question}
                  </p>
                  <p className="text-xs text-[#F4EFE6]/60">
                    Trọng tâm đánh giá: {activeScenario.evaluationFocus.join(' · ')}
                  </p>
                </div>

                {/* Editable Fixed Cards */}
                <div className="space-y-2.5 border-t border-[#D9BD83]/15 pt-4">
                  <p className="text-xs font-medium text-[#D9BD83]">
                    Bộ bài cố định ({spreadConfig.cardCount} lá — khóa cố định cho A/B/C)
                  </p>
                  <div className="space-y-2">
                    {spreadConfig.positions.map((pos, idx) => {
                      const spec = fixedCards[idx] ?? {
                        cardId: TAROT_DECK[idx].id,
                        orientation: 'upright' as CardOrientation,
                        positionIndex: idx,
                      };
                      return (
                        <div
                          key={pos.key}
                          className="grid items-center gap-2 sm:grid-cols-[150px_1fr_130px]"
                        >
                          <span className="text-xs text-[#F4EFE6]/75">
                            {idx + 1}. {pos.labelVi}
                          </span>
                          <select
                            aria-label={`Chọn lá cố định vị trí ${idx + 1}`}
                            value={spec.cardId}
                            onChange={(e) => {
                              const val = e.target.value;
                              setFixedCards((prev) =>
                                prev.map((item, i) => (i === idx ? { ...item, cardId: val } : item))
                              );
                            }}
                            className="rounded-lg border border-[#D9BD83]/25 bg-[#0A0712] px-2.5 py-1.5 text-xs text-[#F4EFE6] focus:border-[#D9BD83] focus:outline-none"
                          >
                            {TAROT_DECK.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.nameVi} ({c.id})
                              </option>
                            ))}
                          </select>
                          <select
                            aria-label={`Chọn chiều lá vị trí ${idx + 1}`}
                            value={spec.orientation}
                            onChange={(e) => {
                              const orient = e.target.value as CardOrientation;
                              setFixedCards((prev) =>
                                prev.map((item, i) =>
                                  i === idx ? { ...item, orientation: orient } : item
                                )
                              );
                            }}
                            className="rounded-lg border border-[#D9BD83]/25 bg-[#0A0712] px-2.5 py-1.5 text-xs text-[#F4EFE6] focus:border-[#D9BD83] focus:outline-none"
                          >
                            <option value="upright">Xuôi</option>
                            <option value="reversed">Ngược</option>
                          </select>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Execution Controls Grid */}
                <div className="grid gap-3 border-t border-[#D9BD83]/15 pt-4 sm:grid-cols-2 lg:grid-cols-3">
                  <div>
                    <label htmlFor="lab-provider" className="block text-[11px] text-[#F4EFE6]/60">
                      AI Provider
                    </label>
                    <select
                      id="lab-provider"
                      value={provider}
                      onChange={(e) => onSelectProvider(e.target.value as AIProviderMode)}
                      className="mt-1 w-full rounded-lg border border-[#D9BD83]/25 bg-[#0A0712] px-3 py-2 text-xs text-[#F4EFE6] focus:border-[#D9BD83] focus:outline-none"
                    >
                      <option value="mock">Mock Mode (Mô phỏng · 0 phí)</option>
                      <option value="deepseek_ckey">DeepSeek CKEY (OpenAI-compatible)</option>
                      <option value="gemini">Gemini Mode (API thật)</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="lab-model" className="block text-[11px] text-[#F4EFE6]/60">
                      Model
                    </label>
                    <select
                      id="lab-model"
                      value={model}
                      disabled={provider === 'mock'}
                      onChange={(e) => onSelectModel(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#D9BD83]/25 bg-[#0A0712] px-3 py-2 text-xs text-[#F4EFE6] disabled:opacity-50 focus:border-[#D9BD83] focus:outline-none"
                    >
                      {availableModels.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.id}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="lab-style" className="block text-[11px] text-[#F4EFE6]/60">
                      Phong cách
                    </label>
                    <select
                      id="lab-style"
                      value={style}
                      onChange={(e) => setStyle(e.target.value as ReadingStyle)}
                      className="mt-1 w-full rounded-lg border border-[#D9BD83]/25 bg-[#0A0712] px-3 py-2 text-xs text-[#F4EFE6] focus:border-[#D9BD83] focus:outline-none"
                    >
                      {(['gentle', 'direct', 'deep'] as ReadingStyle[]).map((s) => (
                        <option key={s} value={s}>
                          {STYLE_DESCRIPTIONS_VI[s].labelVi}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="lab-intel-mode" className="block text-[11px] text-[#F4EFE6]/60">
                      Dual Intelligence Mode
                    </label>
                    <select
                      id="lab-intel-mode"
                      value={intelligenceMode}
                      onChange={(e) =>
                        handleIntelligenceModeChange(e.target.value as IntelligenceMode)
                      }
                      className="mt-1 w-full rounded-lg border border-[#D9BD83]/25 bg-[#0A0712] px-3 py-2 text-xs text-[#F4EFE6] focus:border-[#D9BD83] focus:outline-none"
                    >
                      <option value="ai_only">AI ONLY (Baseline V1.0)</option>
                      <option value="hybrid_ai">HYBRID AI (V2.0)</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="lab-hybrid-depth" className="block text-[11px] text-[#F4EFE6]/60">
                      Pipeline Optimization
                    </label>
                    <select
                      id="lab-hybrid-depth"
                      value={hybridDepth}
                      onChange={(e) => onSelectHybridDepth(e.target.value as HybridDepth)}
                      className="mt-1 w-full rounded-lg border border-[#D9BD83]/25 bg-[#0A0712] px-3 py-2 text-xs text-[#F4EFE6] focus:border-[#D9BD83] focus:outline-none"
                    >
                      <option value="fast">FAST HYBRID (1 API call)</option>
                      <option value="deep">DEEP HYBRID (Tối đa 2 API calls)</option>
                    </select>
                  </div>

                  {labTab === 'single' && (
                    <div>
                      <label htmlFor="lab-arm" className="block text-[11px] text-[#F4EFE6]/60">
                        Nhánh thực nghiệm
                      </label>
                      <select
                        id="lab-arm"
                        value={experimentArm}
                        onChange={(e) => handleArmChange(e.target.value as ExperimentArm)}
                        className="mt-1 w-full rounded-lg border border-[#D9BD83]/25 bg-[#0A0712] px-3 py-2 text-xs text-[#F4EFE6] focus:border-[#D9BD83] focus:outline-none"
                      >
                        <option value="A_ai_only">A — AI ONLY</option>
                        <option value="B_corpus_10k">B — AI + CORPUS 10K</option>
                        <option value="C_full_hybrid">C — FULL HYBRID AI</option>
                      </select>
                    </div>
                  )}
                </div>

                {runError && (
                  <p role="alert" className="rounded-lg border border-rose-400/35 bg-[#1E0F1D] px-3.5 py-2.5 text-xs text-rose-200">
                    {runError}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  {labTab === 'single' ? (
                    <button
                      type="button"
                      onClick={handleRunTest}
                      disabled={isRunning}
                      className="inline-flex items-center gap-2 rounded-xl bg-[#D9BD83] px-5 py-2.5 text-sm font-semibold text-[#0A0712] hover:bg-[#e4cc9a] disabled:opacity-50"
                    >
                      {isRunning ? (
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      ) : (
                        <Play className="h-4 w-4" aria-hidden="true" />
                      )}
                      Chạy kiểm thử ({experimentArm === 'A_ai_only' ? 'AI ONLY' : experimentArm === 'B_corpus_10k' ? 'Nhánh B' : 'HYBRID AI'})
                    </button>
                  ) : (
                    <div className="space-y-2">
                      <button
                        type="button"
                        onClick={handleRunABCComparison}
                        disabled={isRunningABC || provider === 'deepseek_ckey'}
                        className="inline-flex items-center gap-2 rounded-xl bg-[#D9BD83] px-5 py-2.5 text-sm font-semibold text-[#0A0712] hover:bg-[#e4cc9a] disabled:opacity-50"
                      >
                        {isRunningABC ? (
                          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        ) : (
                          <GitCompareArrows className="h-4 w-4" aria-hidden="true" />
                        )}
                        {provider === 'deepseek_ckey'
                          ? 'Khóa chạy hàng loạt A/B/C cho DeepSeek CKEY'
                          : isRunningABC
                            ? 'Đang chạy song song 3 nhánh A / B / C...'
                            : 'Chạy đối chứng A / B / C'}
                      </button>
                      {provider === 'deepseek_ckey' && (
                        <p className="text-[11px] text-[#D9BD83]/85">
                          Để tránh trừ phí 3 request liên tiếp, DeepSeek CKEY chỉ cho phép chạy từng nhánh đơn lẻ (AI Only hoặc Hybrid).
                        </p>
                      )}
                    </div>
                  )}

                  {labTab === 'single' && runResult && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleCopyResult}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#D9BD83]/35 px-3.5 py-2 text-xs text-[#F4EFE6] hover:border-[#D9BD83]"
                      >
                        {copied ? (
                          <Check className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
                        ) : (
                          <Copy className="h-3.5 w-3.5 text-[#D9BD83]" aria-hidden="true" />
                        )}
                        {copied ? 'Đã sao chép' : 'Sao chép'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleExportJson(
                            runResult,
                            `arcana-v2-${runResult.scenarioId}-${runResult.meta.experimentArm ?? 'ai'}.json`
                          )
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#D9BD83]/35 px-3.5 py-2 text-xs text-[#F4EFE6] hover:border-[#D9BD83]"
                      >
                        <Download className="h-3.5 w-3.5 text-[#D9BD83]" aria-hidden="true" />
                        Xuất JSON
                      </button>
                    </div>
                  )}

                  {labTab === 'abc' && abcResult && (
                    <button
                      type="button"
                      onClick={() =>
                        handleExportJson(
                          abcResult,
                          `arcana-v2-abc-${abcResult.scenarioId}-${abcResult.provider}.json`
                        )
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#D9BD83]/35 px-3.5 py-2 text-xs text-[#F4EFE6] hover:border-[#D9BD83]"
                    >
                      <Download className="h-3.5 w-3.5 text-[#D9BD83]" aria-hidden="true" />
                      Xuất báo cáo A/B/C (.json)
                    </button>
                  )}
                </div>
              </div>

              {/* SINGLE SCENARIO OUTPUT */}
              {labTab === 'single' && !runResult && !isRunning && (
                <div className="flex flex-col items-center justify-center rounded-2xl border border-[#D9BD83]/15 bg-[#150D22]/45 py-14 text-center">
                  <FlaskConical className="h-6 w-6 text-[#D9BD83]/70" aria-hidden="true" />
                  <p className="mt-3 text-sm text-[#F4EFE6]/75">
                    Chọn một tình huống và nhấn “Chạy kiểm thử” để xem lời giải, Grounding Validator 2.0 và Bảng trí tuệ Hybrid.
                  </p>
                </div>
              )}

              {labTab === 'single' && runResult && (
                <div className="space-y-6">
                  <div className="rounded-2xl border border-[#D9BD83]/22 bg-[#150D22]/85 p-6">
                    <ReadingDisplay structured={runResult.structured} meta={runResult.meta} />
                  </div>

                  {/* Multi-turn / Correction Follow-up Tester */}
                  <div className="rounded-2xl border border-[#D9BD83]/20 bg-[#150D22]/80 p-5 space-y-4">
                    <div className="flex items-center gap-2">
                      <MessageSquarePlus className="h-4 w-4 text-[#D9BD83]" aria-hidden="true" />
                      <h3 className="text-sm font-medium text-[#F4EFE6]">
                        Kiểm thử lượt hội thoại tiếp nối (Đính chính / Đổi quyết định)
                      </h3>
                    </div>
                    <textarea
                      rows={2}
                      aria-label="Nội dung lượt tiếp nối trong Developer Lab"
                      value={customFollowUp}
                      onChange={(e) => setCustomFollowUp(e.target.value)}
                      placeholder="Nhập câu hỏi tiếp nối hoặc lời đính chính để kiểm tra trí nhớ phiên..."
                      className="w-full rounded-xl border border-[#D9BD83]/25 bg-[#0A0712] px-3.5 py-2.5 text-xs text-[#F4EFE6] placeholder:text-[#F4EFE6]/35 focus:border-[#D9BD83] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleRunFollowUpTurn}
                      disabled={isRunningFollowUp || customFollowUp.trim().length < 2}
                      className="inline-flex items-center gap-2 rounded-lg border border-[#D9BD83]/50 bg-[#211332] px-4 py-2 text-xs font-medium text-[#F4EFE6] hover:border-[#D9BD83] disabled:opacity-45"
                    >
                      {isRunningFollowUp && (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      )}
                      Chạy lượt tiếp nối (giữ nguyên bộ bài)
                    </button>

                    {runResult.followUp && (
                      <div className="mt-4 border-t border-[#D9BD83]/15 pt-5">
                        <p className="mb-3 text-xs text-[#D9BD83]">
                          Phản hồi lượt tiếp nối cho: “{runResult.followUp.prompt}”
                        </p>
                        <ReadingDisplay
                          structured={runResult.followUp.structured}
                          meta={runResult.followUp.meta}
                          compact={true}
                        />
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* CONTROLLED A/B/C OUTPUT */}
              {labTab === 'abc' && !abcResult && !isRunningABC && (
                <div className="flex flex-col items-center justify-center rounded-2xl border border-[#D9BD83]/15 bg-[#150D22]/45 py-14 text-center px-6">
                  <GitCompareArrows className="h-6 w-6 text-[#D9BD83]/70" aria-hidden="true" />
                  <p className="mt-3 text-sm text-[#F4EFE6]/80">
                    Chạy kiểm thử đối chứng A / B / C trên cùng model, cùng câu hỏi và cùng bộ lá bài cố định.
                  </p>
                  <p className="mt-1 text-xs text-[#F4EFE6]/55">
                    A: AI ONLY · B: AI + CORPUS 10K · C: AI + CORPUS 10K + TÂM LÝ 2.0 + WOW + SIGNATURE
                  </p>
                </div>
              )}

              {labTab === 'abc' && abcResult && (
                <div className="space-y-6">
                  {/* Comparison Metrics Matrix */}
                  <div className="rounded-2xl border border-[#D9BD83]/22 bg-[#150D22]/85 p-5 space-y-3">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h3 className="font-serif text-xl font-semibold text-[#F4EFE6]">
                        Bảng đối chứng A / B / C — {abcResult.scenarioId}
                      </h3>
                      <span className="font-mono text-xs text-[#D9BD83]">
                        Corpus: {abcResult.corpusStatus} · Model: {abcResult.model}
                      </span>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-[#D9BD83]/15 text-[#F4EFE6]/55">
                            <th className="py-2 pr-3 font-medium">Nhánh</th>
                            <th className="py-2 pr-3 font-medium">Corpus nén</th>
                            <th className="py-2 pr-3 font-medium">Grounding 2.0</th>
                            <th className="py-2 pr-3 font-medium">Tokens (In/Out)</th>
                            <th className="py-2 pr-3 font-medium">Độ trễ</th>
                            <th className="py-2 font-medium">Signature / WOW</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#D9BD83]/10 font-mono tabular-nums">
                          {([abcResult.arms.A, abcResult.arms.B, abcResult.arms.C] as const).map(
                            (armRun) => (
                              <tr key={armRun.arm}>
                                <td className="py-2.5 pr-3 font-sans font-medium text-[#F4EFE6]">
                                  {armRun.labelVi}
                                </td>
                                <td className="py-2.5 pr-3 text-[#D9BD83]">
                                  {armRun.meta.hybrid?.compressedCount ?? 0} đoạn
                                </td>
                                <td
                                  className={`py-2.5 pr-3 ${
                                    armRun.meta.grounding?.passed
                                      ? 'text-emerald-300'
                                      : 'text-rose-300'
                                  }`}
                                >
                                  {armRun.meta.grounding?.passed ? 'PASSED' : 'FAILED'}
                                </td>
                                <td className="py-2.5 pr-3 text-[#F4EFE6]/80">
                                  {armRun.meta.inputTokens} / {armRun.meta.outputTokens}
                                </td>
                                <td className="py-2.5 pr-3 text-[#F4EFE6]/80">
                                  {armRun.meta.responseTimeMs} ms
                                </td>
                                <td className="py-2.5 text-[#F4EFE6]/70">
                                  {armRun.meta.hybrid?.signatureInsightUsedId ?? '—'} /{' '}
                                  {armRun.meta.hybrid?.wowPatternUsedId ?? '—'}
                                </td>
                              </tr>
                            )
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Three Arm Verbatim Panels */}
                  <div className="space-y-5">
                    {([abcResult.arms.A, abcResult.arms.B, abcResult.arms.C] as const).map(
                      (armRun) => (
                        <div
                          key={armRun.arm}
                          className="rounded-2xl border border-[#D9BD83]/20 bg-[#150D22]/85 p-5 space-y-4"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D9BD83]/15 pb-2.5">
                            <h4 className="font-serif text-lg font-semibold text-[#D9BD83]">
                              {armRun.labelVi}
                            </h4>
                            <span className="font-mono text-[11px] text-[#F4EFE6]/60 tabular-nums">
                              {armRun.meta.responseTimeMs} ms · Grounding:{' '}
                              {armRun.meta.grounding?.passed ? 'PASS' : 'FAIL'}
                            </span>
                          </div>

                          <div className="space-y-3 text-sm leading-relaxed text-[#F4EFE6]/90">
                            <p className="font-medium text-[#F4EFE6]">
                              {armRun.structured.directAnswer}
                            </p>
                            <p className="text-xs leading-relaxed text-[#F4EFE6]/80 whitespace-pre-line">
                              {armRun.structured.reading}
                            </p>
                            <div className="grid gap-3 border-t border-[#D9BD83]/12 pt-3 md:grid-cols-2 text-xs">
                              <div>
                                <p className="font-medium text-[#D9BD83]">Góc nhìn tâm lý</p>
                                <p className="mt-1 text-[#F4EFE6]/80">
                                  {armRun.structured.psychologicalInsight}
                                </p>
                              </div>
                              <div>
                                <p className="font-medium text-[#D9BD83]">Hướng ứng xử</p>
                                <p className="mt-1 text-[#F4EFE6]/80">
                                  {armRun.structured.practicalGuidance}
                                </p>
                              </div>
                            </div>
                            {armRun.structured.signatureInsight && (
                              <p className="border-y border-[#D9BD83]/20 py-2.5 text-center font-serif text-base italic text-[#F4EFE6]">
                                “{armRun.structured.signatureInsight}”
                              </p>
                            )}
                          </div>

                          <DeveloperIntelligencePanel meta={armRun.meta} />
                        </div>
                      )
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
