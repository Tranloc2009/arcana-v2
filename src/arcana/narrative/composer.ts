import type { Recall } from "../memory/engine";
import { fingerprint } from "../memory/fingerprint";
import { application } from "./applications";
import { sessionPlan } from "../reasoning";
import type { Session } from "../engine";
import type { Corpus, Query } from "../corpus";
import { buildArgument } from "./argument";
import { segment, planNarrative, type Segment } from "./planner";
import { resolveFocus, respond } from "./followup";
import { repeated, sentences } from "./repetition";
import { generic } from "./generic";
import { unsupported } from "./claims";
import { relevant } from "./relevance";
import {
  evaluateEmotionalGranularity,
  getOfflineEmotionalGranularityRecords,
} from "../../shared/emotionalGranularity";
import { mapArcanaDrawToDrawnCards } from "../../hybrid/readingEngineAdapter";
import { runArcanaIntelligenceV7 } from "../../shared/v7/pipelineV7";

export function compose(
  s: Session,
  follow = "",
  corpus?: Corpus,
  debug = false,
  recall?: Recall,
) {
  const extra = !follow && s.roles.at(-1) === "Làm rõ" && !!s.messages.length;
  const p = sessionPlan(s, follow, !!follow || extra),
    { a, drawn } = p;
  if (
    recall?.facts.includes("stopWaiting") &&
    !p.events.includes("waiting") &&
    !p.events.includes("stopWaiting")
  ) {
    p.events.push("stopWaiting");
    p.lens = "stop";
  }
  const arg = buildArgument(p),
    { core } = arg;
  const removed: string[] = [];
  const finish = (claims: Segment[], used: string[] = []) => {
    const text = claims
      .map(
        (x, i) =>
          (i === 0
            ? ""
            : (x.kind === "card" &&
                  claims[i - 1].kind === "card" &&
                  claims[i - 2]?.kind !== "card") ||
                ["emotion", "fact"].includes(claims[i - 1].kind)
              ? " "
              : "\n\n") + x.text,
      )
      .join("");
    return {
      text,
      used,
      debug: debug
        ? {
            claims: claims.map((c) => ({
              ...c,
              offset: text.indexOf(c.text),
              evidence: c.turns.flatMap((n) =>
                p.active
                  .filter((t) => t.index === n)
                  .map((t) => ({
                    turn: n,
                    kind: t.hypothetical
                      ? "question-or-hypothesis"
                      : t.correction
                        ? "correction"
                        : "user-statement",
                    signals: t.events,
                  })),
              ),
              support: arg.cards
                .filter((i) => c.cardIds.includes(i.card.id))
                .map((i) => ({
                  id: i.card.id,
                  role: i.card.role,
                  orientation: i.card.rev ? "reversed" : "upright",
                  fragment: i.fragment,
                  sourceText: i.card.meaning,
                  verbatim: c.text.includes(i.card.meaning),
                  interpretation: i.verb,
                })),
              external: c.kind === "external" ? used : [],
            })),
            removed,
            active: p.active.map((t) => ({
              turn: t.index,
              input: t.raw,
              events: t.events,
              hypothetical: t.hypothetical,
            })),
            cards: drawn.map((c) => ({
              id: c.id,
              label: c.label,
              role: c.role,
            })),
            edges: arg.network.edges,
            core,
          }
        : undefined,
    };
  };
  const stop = (msg: string) =>
    finish([segment(arg, "limit", msg, [], ["policy:boundary"])]);
  if (a.boundary) return stop(a.boundary);
  const focus = resolveFocus(p);
  if (!focus || a.refs.some((c) => !drawn.some((d) => d.id === c.id)))
    return stop(
      a.ref
        ? "Lá bạn nhắc tới chưa xuất hiện trong phiên này."
        : "Vị trí đó chưa có trong trải bài.",
    );
  if (!follow && a.intent === "OutOfScope" && !s.topic)
    return stop("Bạn muốn làm rõ điều gì trong tình huống này?");
  const short = !!follow || extra;
  const query: Query = {
    cards: drawn.map((c) => ({
      id: c.id,
      role: c.role,
      rev: c.rev,
      theme: c.key,
    })),
    intent: a.intent,
    topic: core.topicName,
    themes: [core.lens, ...p.memory.feelings],
    facts: [
      ...new Set([
        ...p.events,
        ...p.memory.facts,
        ...(recall?.facts || []),
        ...(recall?.currentFacts || []),
      ]),
    ],
    q: a.q,
    focus: a.ref?.id,
    used: s.used,
    functions: follow
      ? ["FollowUp", "Clarification"]
      : [
          "CardMeaning",
          "PositionInterpretation",
          "Connection",
          "Contrast",
          "ContextualMeaning",
          "Summary",
          "EmotionalReflection",
          "PracticalGuidance",
        ],
  };
  let blocks: Segment[];
  if (follow) blocks = [respond(p, arg, s, focus)];
  else if (extra) {
    const last = arg.cards.at(-1)!,
      before =
        arg.cards.slice(0, -1).find((x) => x === arg.network.pivot) ??
        arg.cards[0];
    blocks = [
      segment(
        arg,
        "clarifier",
        "Về " +
          core.subject +
          ", " +
          last.card.label +
          " bổ sung một góc nhìn cho " +
          before.card.name +
          ". " +
          last.card.meaning +
          " Bạn có thể " +
          last.verb +
          ". " +
          core.ask,
        [before, last],
      ),
    ];
  } else blocks = planNarrative(arg, s);
  if (recall) {
    const specific = /ExplainCard|ExplainConnection|AddClarifierCard/.test(
      a.intent,
    );
    if (recall.ask) {
      if (follow) return finish([segment(arg, "identity", recall.ask)]);
      blocks = blocks.filter((b) => b.kind !== "questionEnd");
      blocks.push(segment(arg, "identity", recall.ask));
    } else if (!specific) {
      if (
        recall.bridge &&
        !p.explained.some((t) => t.includes(recall.bridge))
      ) {
        const context = segment(
          arg,
          "memory",
          recall.bridge,
          [],
          recall.matches.slice(0, 1).map((m) => m.source),
        );
        if (follow && recall.replace) {
          blocks = [context];
          if (
            recall.confirmed &&
            recall.matches.length &&
            !recall.bridge.endsWith("?") &&
            !recall.facts.includes("stopWaiting")
          ) {
            const pivot = arg.network.pivot;
            const line =
              "Đọc " +
              pivot.card.name +
              " ở vị trí " +
              pivot.card.role.toLowerCase() +
              ", mình sẽ " +
              pivot.verb +
              ".";
            if (
              !recall.priorAdvice.includes(fingerprint(line)) &&
              !p.explained.some((t) => t.includes(pivot.verb))
            )
              blocks.push(segment(arg, "reflection", line, [pivot]));
          }
        } else if (!follow || recall.confirmed) blocks.unshift(context);
      }
      if (
        recall.facts.includes("stopWaiting") &&
        !p.current.events.includes("stopWaiting")
      )
        blocks = blocks.filter(
          (b) => !b.text.includes("Bạn đã nói mình không muốn chờ nữa"),
        );
      const seenAdvice = new Set(recall.priorAdvice);
      const known = (text: string) =>
        sentences(text).some((t) => seenAdvice.has(fingerprint(t)));

      blocks = blocks.filter((b) => b.kind !== "action" || !known(b.text));
      const end = blocks.find(
        (b) =>
          b.kind === "questionEnd" ||
          b.kind === "action" ||
          b.kind === "clarify",
      );
      if (end && known(end.text)) {
        const replacement = [
          ...arg.cards.map((c) => application(core, c.mode)),
          core.ask,
          core.action,
          "Điều gì vừa thay đổi cách bạn nhìn về " + core.subject + "?",
        ].find(
          (line) => !known(line) && !blocks.some((b) => b.text.includes(line)),
        );
        if (replacement) end.text = replacement;
        else blocks = blocks.filter((b) => b !== end);
      }
    }
  }
  const hit =
    !recall?.ask && core.lens !== "stop" && !p.current.switchPerson
      ? corpus?.rank(query)
      : undefined;
  if (
    hit &&
    !repeated(hit.text, p.explained) &&
    !sentences(hit.text).some((t) =>
      recall?.priorAdvice.includes(fingerprint(t)),
    ) &&
    !hit.themes.some((t) => hit.text.includes("“" + t + "”")) &&
    !drawn.some((c) => hit.text.includes("“" + c.key + "”")) &&
    !/\[.*\]|\{.*\}|\b(?:card_id|metadata|theme|keyword|intent|fragment|role)\b/iu.test(
      hit.text,
    )
  ) {
    const items = arg.cards.filter((x) => hit.cardIds.includes(x.card.id));
    blocks.splice(
      short ? blocks.length : blocks.length - 1,
      0,
      segment(arg, "external", hit.text, items, [hit.id]),
    );
  }
  // ARCANA V7 Psychological Intelligence Engine (100% local / Web Worker safe, 0 API calls)
  const v7DrawnCards = mapArcanaDrawToDrawnCards(s.picked, s.roles);
  const v7History = s.messages.map((content, idx) => ({
    id: `${s.id}-h${idx}`,
    role: (idx % 2 === 0 ? "reader" : "user") as "reader" | "user",
    content,
    timestamp: s.date,
  }));
  const v7Result =
    !recall?.ask &&
    a.intent !== "ExplainCard" &&
    a.intent !== "ExplainConnection" &&
    a.intent !== "AddClarifierCard"
      ? runArcanaIntelligenceV7({
          question: s.question,
          drawnCards: v7DrawnCards,
          history: v7History,
          followUpMessage: follow || undefined,
        })
      : null;

  const v7UsedTags: string[] = [];
  if (v7Result && v7Result.barnumCheck.passed) {
    // 1. Honor explicit user follow-up entity correction (e.g. "Không, ý tôi là người mới...")
    if (follow && v7Result.deepContext.corrections.length > 0) {
      const correctionLead = `Mình đã cập nhật theo phần bạn vừa làm rõ: ${v7Result.responsePlan.primaryFocusVi}`;
      if (!blocks.some((b) => b.text.includes(correctionLead))) {
        blocks.unshift(segment(arg, "reflection", correctionLead, [], ["v7_correction"]));
        v7UsedTags.push("v7_correction");
      }
    }

    // 2. Inject complex / double-sided psychological reflection when grounded & non-redundant
    const reflectionLine = v7Result.responsePlan.complexOrDoubleSidedReflectionVi;
    if (
      reflectionLine &&
      !repeated(reflectionLine, p.explained) &&
      !blocks.some((b) => b.text.includes(reflectionLine))
    ) {
      const insertAt = short ? blocks.length : Math.max(1, blocks.length - 1);
      blocks.splice(
        insertAt,
        0,
        segment(
          arg,
          "reflection",
          reflectionLine,
          [],
          [
            v7Result.hypotheses[0]
              ? `v7_mech:${v7Result.hypotheses[0].mechanismId}`
              : "v7_reflection",
          ],
        ),
      );
      if (v7Result.hypotheses[0]) {
        v7UsedTags.push(`v7_mech:${v7Result.hypotheses[0].mechanismId}`);
      }
    }

    // 3. Inject Counterfactual balance on ambiguous relationship stories (never claim mind-reading!)
    if (
      !short &&
      v7Result.responsePlan.counterfactualAlternativesVi.length >= 2 &&
      v7Result.responsiveness.applicable
    ) {
      const cfText = `Góc nhìn song song cần giữ mở: ${v7Result.responsePlan.counterfactualAlternativesVi[0]} Tuy nhiên, cũng có khả năng ${v7Result.responsePlan.counterfactualAlternativesVi[1].charAt(0).toLowerCase()}${v7Result.responsePlan.counterfactualAlternativesVi[1].slice(1)}`;
      if (!repeated(cfText, p.explained) && !blocks.some((b) => b.text.includes(cfText))) {
        blocks.splice(
          Math.max(1, blocks.length - 1),
          0,
          segment(arg, "reflection", cfText, [], ["v7_counterfactual"]),
        );
        v7UsedTags.push("v7_counterfactual");
      }
    }

    // 4. Inject Golden Insight V7 ONLY when hard-gate & quality threshold pass (never forced!)
    if (v7Result.goldenInsight.selected && !short) {
      const giText = `✦ Điểm nhấn tâm lý: ${v7Result.goldenInsight.selected.textVi}`;
      if (!repeated(giText, p.explained) && !blocks.some((b) => b.text.includes(giText))) {
        blocks.splice(
          Math.max(1, blocks.length - 1),
          0,
          segment(
            arg,
            "reflection",
            giText,
            [],
            [`v7_golden:${v7Result.goldenInsight.selected.mechanismId}`],
          ),
        );
        v7UsedTags.push(`v7_golden:${v7Result.goldenInsight.selected.mechanismId}`);
      }
    }

    // 5. Honor explicit no_advice / only_listen constraint by dropping unsolicited action blocks
    if (!v7Result.responsePlan.practicalGuidanceAllowed) {
      blocks = blocks.filter((b) => b.kind !== "action");
    }
  }

  // Context-gated Emotional Granularity for Offline Symbolic Intelligence
  // Strictly secondary to Tarot cards; never auto-assumes emotion from cards or negated/third-party statements.
  const granEval =
    !recall?.ask &&
    a.intent !== "ExplainCard" &&
    a.intent !== "ExplainConnection" &&
    a.intent !== "AddClarifierCard"
      ? evaluateEmotionalGranularity({
          question: s.question,
          followUpMessage: follow,
          records: getOfflineEmotionalGranularityRecords(),
          maxSelected: 1,
        })
      : null;
  const offlineGranularity = granEval?.selectedRecords[0] ?? null;
  if (
    offlineGranularity &&
    !repeated(offlineGranularity.mirroringCue, p.explained) &&
    !blocks.some((b) => b.text.includes(offlineGranularity.mirroringCue))
  ) {
    const insertAt = short
      ? blocks.length
      : Math.max(1, blocks.length - 1);
    blocks.splice(
      insertAt,
      0,
      segment(
        arg,
        "emotion",
        offlineGranularity.mirroringCue,
        [],
        [`emotional_granularity:${offlineGranularity.id}`],
      ),
    );
  }
  const approved: Segment[] = [];
  const seen: string[] = [];
  for (const block of blocks) {
    if (
      unsupported(block.text, p) ||
      generic(block.text, core) ||
      !relevant(block.text, core)
    ) {
      removed.push(block.kind);
      continue;
    }
    if (block.kind === "positions" || block.kind === "identity" || short) {
      if (short && p.explained.includes(block.text)) {
        removed.push("repeat");
        continue;
      }
      approved.push(block);
      continue;
    }
    const unique = sentences(block.text).filter((line) => {
      if (repeated(line, seen)) {
        removed.push("repeat");
        return false;
      }
      seen.push(line);
      return true;
    });
    if (unique.length) approved.push({ ...block, text: unique.join(" ") });
  }
  if (
    !approved.some((b) => b.kind !== "external") ||
    (!short &&
      !recall?.bridge &&
      generic(approved.map((x) => x.text).join(" "), core, true))
  )
    return stop(
      "Mình cần thêm một chi tiết về " + core.subject + ". " + core.ask,
    );
  const usedIds: string[] = [];
  if (hit && approved.some((x) => x.kind === "external")) {
    usedIds.push(hit.id);
  }
  if (
    offlineGranularity &&
    approved.some((x) =>
      x.fragments.includes(`emotional_granularity:${offlineGranularity.id}`),
    )
  ) {
    usedIds.push(`emotional_granularity:${offlineGranularity.id}`);
  }
  for (const tag of v7UsedTags) {
    if (approved.some((x) => x.fragments.includes(tag))) {
      usedIds.push(tag);
    }
  }
  return finish(approved, usedIds);
}
// Opt-in inspector for local development. No data is logged, persisted or sent by the worker.
export const explainReading = (s: Session, follow = "", pack?: Corpus) =>
  compose(s, follow, pack, true);
