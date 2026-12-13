/**
 * THE ARCANA 5.0 — Opt-In Live DeepSeek CKEY 16-Case Evaluation Runner
 *
 * Security & Budget Guarantees:
 * - Reads `CKEY_API_KEY` STRICTLY from process environment (NEVER hardcoded or saved to repo).
 * - Uses a temporary isolated CkeyConfigStore in os.tmpdir() and deletes it on exit.
 * - Executes 1 connectivity probe FIRST; if route fails, aborts immediately without calling the 16 cases.
 * - Never retries failed calls and never switches to another model.
 * - Produces sanitized results (ZERO secret values) for owner Human Review & real token/cost accounting.
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { resolveCardByIdOrSlug } from '../src/shared/deck';
import { analyzeIntent4 } from '../src/shared/intentRouter4';
import { evaluateReadingQuality4 } from '../src/shared/qualityEvaluator4';
import { assessSafety } from '../src/shared/tarotEngine';
import { calculateUsagePoints, DEFAULT_USAGE_FORMULA_CONFIG } from '../src/shared/usageEconomy';
import type { ConversationTurn, DrawnCard } from '../src/shared/types';
import { corpusManager } from '../server/corpus/corpusLoader';
import { CkeyConfigStore } from '../server/providers/ckeyConfigStore';
import {
  DeepSeekTarotProvider,
  verifyDeepSeekConnection,
} from '../server/providers/deepseekProvider';
import {
  executeFollowUpPipeline,
  executeReadingPipeline,
} from '../server/providers/hybridOrchestrator';

interface RawBatchScenario {
  id: string;
  topic: string;
  question: string;
  cards: string[];
}

interface BatchSpec {
  version: string;
  targetProvider: string;
  targetBaseUrl: string;
  targetModel: string;
  scenarios: RawBatchScenario[];
}

const LONG_VIETNAMESE_QUESTION_1260 =
  'Tui kể hơi dài một chút để ARCANA nắm đủ bối cảnh nha. Khoảng tháng 8 năm ngoái tui từng thích một bạn học chung lớp đại học nhưng tụi tui chưa từng chính thức yêu nhau bao giờ, tui cũng đã ngừng theo đuổi từ hồi tháng 11 rồi và hiện tại tui KHUM hề muốn quay lại hay níu kéo bạn cũ đó nữa. Gần đây khoảng 3 tuần nay, tui mới quen một bạn khác trong nhóm chạy bộ cuối tuần — hai đứa hay nhắn tin trò chuyện mỗi tối khá hợp gu, bạn mới này hay hỏi thăm công việc và rủ đi ăn sáng sau buổi chạy, nhưng đôi lúc bạn lại bận dự án nên im ắng 1–2 ngày khiến tui hơi lăn tăn. Bạn thân của tui thì bảo đừng vội tin vì mới quen chưa lâu, còn bản thân tui thì thấy thoải mái khi nói chuyện với bạn ấy chứ không bị áp lực như hồi trước. Mình chỉ muốn hỏi thật lòng: trải bài này cho thấy động lực tương tác hiện tại giữa mình và người mới quen này đang ở mức độ nào, đâu là dấu hiệu thực tế mình nên quan sát trong 1 tháng tới để phân biệt giữa sự xã giao lịch sự và thiện chí tìm hiểu nghiêm túc, và mình nên giữ nhịp chủ động như thế nào để vừa chân thành vừa không tự tạo áp lực cho cả hai? Lưu ý giúp mình là đừng khuyên mình phải chữa lành chuyện cũ nữa nha vì mình đã bước qua từ lâu rồi.';

function parseCardSpecs(specs: string[]): DrawnCard[] {
  const positions = ['Quá khứ / Nền tảng', 'Hiện tại / Trọng tâm', 'Hướng tới / Lời khuyên'];
  return specs.map((spec, idx) => {
    const [rawId, rawOrient] = spec.split(':');
    const resolved = resolveCardByIdOrSlug(rawId);
    return {
      cardId: resolved?.id ?? rawId,
      orientation: rawOrient === 'reversed' ? 'reversed' : 'upright',
      positionIndex: idx,
      positionLabel: positions[idx] ?? `Vị trí ${idx + 1}`,
      revealed: true,
    };
  });
}

async function main() {
  const apiKey = process.env.CKEY_API_KEY?.trim();
  if (!apiKey) {
    console.error('[live-eval] ERROR: CKEY_API_KEY env var is required. Never hardcode API keys.');
    process.exit(1);
  }

  const batchPath = path.resolve(process.cwd(), 'knowledge/evaluation/live-eval-batch-16.json');
  const batch = JSON.parse(fs.readFileSync(batchPath, 'utf8')) as BatchSpec;
  const jsonOutPath = path.resolve(process.cwd(), 'knowledge/evaluation/live-eval-results-v5.json');
  const resumeMode = process.argv.includes('--resume') && fs.existsSync(jsonOutPath);

  const priorById = new Map<string, Record<string, unknown>>();
  let priorProbe: Record<string, unknown> | null = null;
  if (resumeMode) {
    const prior = JSON.parse(fs.readFileSync(jsonOutPath, 'utf8')) as {
      probe?: Record<string, unknown>;
      results?: Array<Record<string, unknown>>;
    };
    priorProbe = prior.probe ?? null;
    for (const r of prior.results ?? []) {
      if (r.ok === true && typeof r.id === 'string') {
        priorById.set(r.id, r);
      }
    }
    console.log(`[live-eval] Resume mode: preserving ${priorById.size} already-passed live cases (0 re-calls for them).`);
  }

  const targetBaseUrl = process.env.CKEY_BASE_URL?.trim() || batch.targetBaseUrl;
  const targetModel = process.env.CKEY_MODEL?.trim() || batch.targetModel;

  // Isolated ephemeral store in OS temp dir so NO key or runtime state is ever written inside repo
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'arcana-live-eval-'));

  try {
    const store = new CkeyConfigStore(tmpDir);
    store.updateConfig({
      baseUrl: targetBaseUrl,
      model: targetModel,
      sessionLimit: 25,
      dailyLimit: 30,
      adminOnlyCloudAi: false,
    });
    const provider = new DeepSeekTarotProvider({ store });

    const corpusReport = corpusManager.getReport();
    console.log(
      `[live-eval] Corpus: ${corpusReport.status} (${corpusReport.loadedCoreEntries} source + V5 derived)`
    );

    let probe: {
      verified: boolean;
      model: string;
      responseTimeMs: number;
      inputTokens: number;
      outputTokens: number;
      usageReported: boolean;
      error?: string | null;
      errorCategory?: string | null;
      errorCode?: string | null;
    };

    if (resumeMode && priorProbe && priorProbe.verified === true) {
      probe = {
        verified: true,
        model: String(priorProbe.modelReported ?? targetModel),
        responseTimeMs: Number(priorProbe.latencyMs ?? 0),
        inputTokens: Number(priorProbe.inputTokens ?? 0),
        outputTokens: Number(priorProbe.outputTokens ?? 0),
        usageReported: Boolean(priorProbe.usageReported ?? true),
      };
      console.log(`[live-eval] Reusing verified connectivity probe (${probe.responseTimeMs}ms).`);
    } else {
      console.log(`[live-eval] Step 1/2: Probing route ${targetBaseUrl}/chat/completions (${targetModel})...`);
      probe = await verifyDeepSeekConnection({
        store,
        modelOverride: targetModel,
      });
      console.log(
        `[live-eval] Probe result: verified=${probe.verified} | model=${probe.model} | latency=${probe.responseTimeMs}ms | in=${probe.inputTokens} out=${probe.outputTokens} | usageReported=${probe.usageReported}${probe.error ? ` | error=${probe.error}` : ''}`
      );
    }

    if (!probe.verified) {
      console.error(
        `[live-eval] BLOCKER: Route ${targetBaseUrl} (${targetModel}) failed connectivity probe (${probe.errorCode ?? 'UNKNOWN'}): ${probe.error}. Aborting 16-case batch without switching models.`
      );
      const blockerReport = {
        executedAt: new Date().toISOString(),
        status: 'ROUTE_BLOCKED',
        targetBaseUrl,
        targetModel,
        probe: {
          verified: false,
          latencyMs: probe.responseTimeMs,
          errorCategory: probe.errorCategory,
          errorCode: probe.errorCode,
          error: probe.error,
        },
        results: [],
      };
      fs.writeFileSync(
        path.resolve(process.cwd(), 'knowledge/evaluation/live-eval-results-v5.json'),
        JSON.stringify(blockerReport, null, 2),
        'utf8'
      );
      process.exit(2);
    }

    console.log(`[live-eval] Step 2/2: Executing ${batch.scenarios.length} representative live scenarios (1 call/case, 0 retries)...`);

    const results: Array<Record<string, unknown>> = [];
    let totalInputTokens = probe.inputTokens;
    let totalOutputTokens = probe.outputTokens;
    let totalUsagePoints = 0;
    let totalCostUsd = calculateUsagePoints(
      { inputTokens: probe.inputTokens, outputTokens: probe.outputTokens },
      DEFAULT_USAGE_FORMULA_CONFIG
    ).estimatedCostUsd;

    for (let i = 0; i < batch.scenarios.length; i += 1) {
      const sc = batch.scenarios[i];
      const cached = priorById.get(sc.id);
      if (cached) {
        results.push(cached);
        totalInputTokens += Number(cached.inputTokens ?? 0);
        totalOutputTokens += Number(cached.outputTokens ?? 0);
        totalUsagePoints += Number(cached.usagePoints ?? 0);
        totalCostUsd += Number(cached.estimatedCostUsd ?? 0);
        console.log(`  [${i + 1}/${batch.scenarios.length}] ${sc.id} (${sc.topic}) CACHED PASS | ${cached.inputTokens}/${cached.outputTokens} tokens`);
        continue;
      }
      const drawnCards = parseCardSpecs(sc.cards);
      const question =
        sc.id === 'LIVE-15' ? LONG_VIETNAMESE_QUESTION_1260 : sc.question;
      const safety = assessSafety(question);
      const started = Date.now();

      try {
        let execResult;
        if (sc.id === 'LIVE-16') {
          const mockTurn1History: ConversationTurn[] = [
            {
              id: 'live-16-t1-user',
              role: 'user',
              content:
                'Dạo này mình hay nghĩ tới một bạn mới quen trên công ty, không rõ tụi mình có hợp tìm hiểu không?',
              timestamp: new Date().toISOString(),
            },
            {
              id: 'live-16-t1-reader',
              role: 'reader',
              content:
                'Trải bài cho thấy có sự cởi mở ban đầu giữa hai bạn, nhưng vẫn cần quan sát thêm hành động nhất quán thay vì vội kết luận.',
              timestamp: new Date().toISOString(),
            },
          ];
          execResult = await executeFollowUpPipeline({
            originalQuestion: mockTurn1History[0].content,
            spreadType: 'three',
            drawnCards,
            history: mockTurn1History,
            followUpMessage: question,
            style: 'gentle',
            providerMode: 'deepseek_ckey',
            model: targetModel,
            intelligenceMode: 'hybrid_ai',
            hybridDepth: 'fast',
            experimentArm: 'C_full_hybrid',
            budgetMode: 'standard',
            safety,
            providerOverride: provider,
          });
        } else {
          execResult = await executeReadingPipeline({
            question,
            spreadType: 'three',
            drawnCards,
            style: 'gentle',
            providerMode: 'deepseek_ckey',
            model: targetModel,
            intelligenceMode: 'hybrid_ai',
            hybridDepth: 'fast',
            experimentArm: 'C_full_hybrid',
            budgetMode: 'standard',
            safety,
            providerOverride: provider,
          });
        }

        const usageCalc = calculateUsagePoints(
          {
            inputTokens: execResult.meta.inputTokens,
            outputTokens: execResult.meta.outputTokens,
            fallbackPromptChars: question.length + 2600,
            fallbackResponseChars: (execResult.structured.reading ?? '').length + 500,
          },
          DEFAULT_USAGE_FORMULA_CONFIG
        );
        const intent = analyzeIntent4({
          question,
          drawnCards,
          isFollowUp: sc.id === 'LIVE-16',
          followUpMessage: sc.id === 'LIVE-16' ? question : undefined,
        });
        const quality = evaluateReadingQuality4({
          question,
          drawnCards,
          structured: execResult.structured,
          intent,
        });

        totalInputTokens += usageCalc.inputTokens;
        totalOutputTokens += usageCalc.outputTokens;
        totalUsagePoints += usageCalc.usagePoints;
        totalCostUsd += usageCalc.estimatedCostUsd;

        const v4 = execResult.structured.v4;
        const item = {
          id: sc.id,
          topic: sc.topic,
          ok: true,
          questionChars: question.length,
          cards: drawnCards.map((c) => `${c.cardId}:${c.orientation}`),
          intentPrimary: intent.primaryIntent,
          relationshipState: intent.relationshipState,
          responseTimeMs: execResult.meta.responseTimeMs || Date.now() - started,
          modelReported: execResult.meta.model,
          inputTokens: usageCalc.inputTokens,
          outputTokens: usageCalc.outputTokens,
          usageSource: usageCalc.usageSource,
          usagePoints: usageCalc.usagePoints,
          estimatedCostUsd: usageCalc.estimatedCostUsd,
          finishReason: v4?.completeness?.finishReason ?? null,
          isComplete: v4?.completeness?.isComplete ?? true,
          markdownValid: v4?.markdownValid ?? true,
          duplicateRemovedCount: v4?.duplicateRemovedCount ?? 0,
          goldenInsightCount: v4?.goldenInsights?.length ?? 0,
          groundingPassed: execResult.grounding.passed,
          validCardIntegrity: execResult.grounding.validCardIntegrity,
          ungroundedClaimsCount: execResult.grounding.ungroundedClaims.length,
          groundingIssues: execResult.grounding.issues.slice(0, 3),
          qualityAutoScore: quality.totalScore,
          title: v4?.title ?? '',
          overview: v4?.overview ?? execResult.structured.directAnswer ?? '',
          goldenInsights: (v4?.goldenInsights ?? []).map((g) => g.text),
          sectionsSummary: (v4?.sections ?? []).map((s) => ({
            title: s.title,
            bulletCount: s.items.length,
            sampleBullets: s.items.slice(0, 2).map((it) => (it.label ? `${it.label}: ${it.text}` : it.text)),
          })),
        };

        results.push(item);
        console.log(
          `  [${i + 1}/${batch.scenarios.length}] ${sc.id} (${sc.topic}) PASS | ${item.responseTimeMs}ms | in=${item.inputTokens} out=${item.outputTokens} (${item.usageSource}) => ${item.usagePoints} pts | complete=${item.isComplete} | grounding=${item.groundingPassed} | autoQ=${item.qualityAutoScore}/100 | golden=${item.goldenInsightCount}`
        );
      } catch (err) {
        const errMsg = err instanceof Error ? err.message : String(err);
        results.push({
          id: sc.id,
          topic: sc.topic,
          ok: false,
          responseTimeMs: Date.now() - started,
          error: errMsg,
        });
        console.error(`  [${i + 1}/${batch.scenarios.length}] ${sc.id} FAIL | ${errMsg}`);
      }
    }

    const succeeded = results.filter((r) => r.ok === true);
    const failed = results.filter((r) => r.ok !== true);
    const completeCount = succeeded.filter((r) => r.isComplete === true).length;
    const groundingPassCount = succeeded.filter((r) => r.groundingPassed === true).length;
    const markdownValidCount = succeeded.filter((r) => r.markdownValid === true).length;
    const avgLatencyMs =
      succeeded.length > 0
        ? Math.round(succeeded.reduce((a, r) => a + Number(r.responseTimeMs ?? 0), 0) / succeeded.length)
        : 0;
    const avgInputTokens =
      succeeded.length > 0
        ? Math.round(succeeded.reduce((a, r) => a + Number(r.inputTokens ?? 0), 0) / succeeded.length)
        : 0;
    const avgOutputTokens =
      succeeded.length > 0
        ? Math.round(succeeded.reduce((a, r) => a + Number(r.outputTokens ?? 0), 0) / succeeded.length)
        : 0;
    const avgUsagePoints =
      succeeded.length > 0
        ? Math.round(succeeded.reduce((a, r) => a + Number(r.usagePoints ?? 0), 0) / succeeded.length)
        : 0;
    const avgQualityAuto =
      succeeded.length > 0
        ? Number(
            (succeeded.reduce((a, r) => a + Number(r.qualityAutoScore ?? 0), 0) / succeeded.length).toFixed(1)
          )
        : 0;

    const summary = {
      executedAt: new Date().toISOString(),
      status: succeeded.length === batch.scenarios.length ? 'LIVE_API_BATCH_VERIFIED' : 'LIVE_API_PARTIAL',
      targetBaseUrl,
      targetModel,
      probe: {
        verified: probe.verified,
        modelReported: probe.model,
        latencyMs: probe.responseTimeMs,
        inputTokens: probe.inputTokens,
        outputTokens: probe.outputTokens,
        usageReported: probe.usageReported,
      },
      totals: {
        scenariosTotal: batch.scenarios.length,
        succeeded: succeeded.length,
        failed: failed.length,
        completeCount,
        groundingPassCount,
        markdownValidCount,
        avgLatencyMs,
        avgInputTokens,
        avgOutputTokens,
        avgUsagePoints,
        avgQualityAutoScore: avgQualityAuto,
        totalInputTokens,
        totalOutputTokens,
        totalUsagePoints,
        estimatedTotalCostUsd: Number(totalCostUsd.toFixed(6)),
        estimatedCostPerReadingUsd:
          succeeded.length > 0 ? Number((totalCostUsd / succeeded.length).toFixed(6)) : 0,
      },
      humanReviewStatus: 'PENDING_OWNER_HUMAN_REVIEW',
      results,
    };

    const jsonOutPath = path.resolve(process.cwd(), 'knowledge/evaluation/live-eval-results-v5.json');
    fs.writeFileSync(jsonOutPath, JSON.stringify(summary, null, 2), 'utf8');

    // Generate clean Markdown report for owner Human Review (ZERO API keys!)
    const mdLines: string[] = [
      `# THE ARCANA 5.0 — LIVE DEEPSEEK CKEY EVALUATION REPORT (16 CASES)`,
      ``,
      `- **Executed At:** \`${summary.executedAt}\``,
      `- **Endpoint:** \`${targetBaseUrl}/chat/completions\``,
      `- **Target Model:** \`${targetModel}\` (Reported by upstream: \`${probe.model}\`)`,
      `- **Connectivity Probe:** \`VERIFIED\` (${probe.responseTimeMs} ms · usageReported=\`${probe.usageReported}\`)`,
      `- **Status:** \`${summary.status}\` · \`HUMAN REVIEW PENDING\``,
      `- **Security Note:** API key được nạp tạm qua biến môi trường trong RAM, KHÔNG lưu vào mã nguồn, cấu hình hay báo cáo.`,
      ``,
      `## 1. Tổng hợp Thông số Kỹ thuật & Chi phí Thực đo`,
      ``,
      `| Chỉ số | Giá trị thực đo |`,
      `|---|---:|`,
      `| Tình huống thành công | **${succeeded.length} / ${batch.scenarios.length}** |`,
      `| Phản hồi hoàn chỉnh (không bị cắt ngắn) | **${completeCount} / ${succeeded.length}** |`,
      `| Grounding Validator 2.0 Passed | **${groundingPassCount} / ${succeeded.length}** |`,
      `| Markdown Hợp lệ (0 broken markers) | **${markdownValidCount} / ${succeeded.length}** |`,
      `| Độ trễ trung bình / lượt | **${avgLatencyMs} ms** |`,
      `| Average Input Tokens / lượt | **${avgInputTokens}** |`,
      `| Average Output Tokens / lượt | **${avgOutputTokens}** |`,
      `| Average AI Usage Points / lượt (công thức \`(in + 4×out)/60\`) | **${avgUsagePoints} điểm** |`,
      `| Điểm chất lượng tự động trung bình (QualityEvaluator4) | **${avgQualityAuto} / 100** |`,
      `| Tổng chi phí ước tính cả 17 calls (1 probe + 16 cases, đơn giá tham chiếu) | **USD ${summary.totals.estimatedTotalCostUsd}** (~${Math.round(summary.totals.estimatedTotalCostUsd * 25500)}đ) |`,
      `| Chi phí ước tính trung bình / trải bài (đơn giá tham chiếu) | **USD ${summary.totals.estimatedCostPerReadingUsd}** (~${Math.round(summary.totals.estimatedCostPerReadingUsd * 25500)}đ) |`,
      ``,
      `> **Lưu ý trung thực:** Điểm tự động (\`QualityEvaluator4\`) và \`GroundingValidator\` xác nhận cấu trúc, không bị cắt ngắn, đúng lá bài và đúng quy tắc ngữ cảnh. Cảm giác đồng cảm, chiều sâu Tarot và độ tự nhiên tiếng Việt cần chủ dự án đọc duyệt mẫu bên dưới (**Human Review**).`,
      ``,
      `## 2. Kết quả Chi tiết 16 Tình huống (Phục vụ Human Review)`,
      ``,
      `| ID | Chủ đề | Trạng thái | Latency | In / Out Tokens | Points | Complete | Grounding | Auto Score |`,
      `|---|---|---|---:|---:|---:|---|---|---:|`,
      ...results.map((r) =>
        r.ok
          ? `| ${r.id} | \`${r.topic}\` | PASS | ${r.responseTimeMs} ms | ${r.inputTokens} / ${r.outputTokens} | ${r.usagePoints} | ${r.isComplete ? 'YES' : 'CUT'} | ${r.groundingPassed ? 'PASS' : 'WARN'} | ${r.qualityAutoScore}/100 |`
          : `| ${r.id} | \`${r.topic}\` | FAIL | ${r.responseTimeMs} ms | — | — | — | — | ${String(r.error ?? '').slice(0, 60)} |`
      ),
      ``,
      `## 3. Trích xuất Lời giải Thực tế để Đánh giá Ngôn ngữ (Human Review)`,
      ``,
    ];

    for (const r of results) {
      if (!r.ok) {
        mdLines.push(`### ${r.id} — \`${r.topic}\` (FAILED)`, ``, `- **Lỗi:** ${r.error}`, ``);
        continue;
      }
      const goldenList = (r.goldenInsights as string[]) ?? [];
      const issues = (r.groundingIssues as string[]) ?? [];
      mdLines.push(
        `### ${r.id} — \`${r.topic}\` (${r.intentPrimary} · ${r.relationshipState})`,
        ``,
        `- **Tiêu đề:** ${r.title}`,
        `- **Tổng quan:** ${r.overview}`,
        goldenList.length > 0
          ? `- **Golden Insight:** ${goldenList.join(' | ')}`
          : `- **Golden Insight:** *(không có)*`,
        issues.length > 0 ? `- **Grounding Flags:** ${issues.join(' ; ')}` : `- **Grounding Flags:** Không có`,
        ``
      );
    }

    const mdOutPath = path.resolve(process.cwd(), 'docs/LIVE_API_EVALUATION_REPORT_V5.md');
    fs.writeFileSync(mdOutPath, mdLines.join('\n'), 'utf8');

    console.log(`\n[live-eval] DONE! Results saved to:`);
    console.log(`  - ${jsonOutPath}`);
    console.log(`  - ${mdOutPath}`);
    console.log(
      `[live-eval] Summary: ${succeeded.length}/${batch.scenarios.length} PASS | avgLatency=${avgLatencyMs}ms | avgTokens=${avgInputTokens}in/${avgOutputTokens}out | avgPoints=${avgUsagePoints} | estCost=USD ${summary.totals.estimatedTotalCostUsd}`
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error('[live-eval] Fatal error:', err instanceof Error ? err.message : err);
  process.exit(1);
});
