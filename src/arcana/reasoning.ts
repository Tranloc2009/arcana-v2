import { signalFor, namesIn } from "./events";
import { analyze, info, type Session } from "./engine";
import { remember } from "./context";
import { detect, lenses, type Lens } from "./situations";
export function sessionPlan(s: Session, follow = "", replay = true) {
  const lines = [
    s.question,
    ...(replay ? s.messages : []).filter(
      (t, i) => i % 2 === 1 && t !== "Lá bổ sung",
    ),
    ...(follow ? [follow] : []),
  ];
  let lastName = "";
  const turns = lines.map((raw, index) => {
    const a = analyze(raw, index ? s.topic : "");
    const correction =
      /\b(dinh chinh|noi nham|thuc ra|that ra|dung hon|y toi la|sua lai|y minh la)\b/.test(
        a.q,
      );
    const names = namesIn(raw),
      person = names.at(-1);
    const changedName = !!person && !!lastName && person !== lastName;
    if (person) lastName = person;
    const switchPerson =
      changedName ||
      /\b(nguoi khac|nguoi moi|ban khac|khong phai nguoi ay|doi tuong khac)\b/.test(
        a.q,
      );
    const time =
      raw.match(
        /hôm qua|hôm nay|ngày mai|tuần (?:trước|sau)|\d+ (?:ngày|tháng|tuần|năm)|tối qua|sáng nay/iu,
      )?.[0] || a.time;
    const signal = signalFor(raw);
    const events: string[] = [];
    const hypothetical =
      /^(neu |gia su|lieu |co phai )/.test(a.q) ||
      (raw.trim().endsWith("?") && !/^(toi|em|minh|tui) (da|dang) /.test(a.q));
    if (signal && !hypothetical) events.push(signal.id);
    if (
      !hypothetical &&
      /it khi.*(chu dong|nhan)|hiem khi|toan (toi|minh) nhan|it chu dong|chua bao gio chu dong/.test(
        a.q,
      )
    )
      events.push("lowInitiative");
    if (
      !hypothetical &&
      /\b(?:ru|moi) (?:(?:toi|minh|em|tui|ban|nhau|ca nhom) )?di (?:choi|an|ca phe|xem phim)\b|\bhen (toi|minh|em)\b/.test(
        a.q,
      ) &&
      !/(khong|chua|chang) (he |con )?(ru|hen|moi)/.test(a.q) &&
      !/\b(toi|minh|em|tui) (?:da |vua |lai )?(ru|moi|hen)\b/.test(a.q)
    )
      events.push("invited");
    if (
      !hypothetical &&
      /nguoi ru la (toi|minh|em)|(?:toi|minh|em) (?:moi la nguoi )?ru/.test(a.q)
    )
      events.push("selfInvited");
    if (a.waiting < 0) events.push("stopWaiting");
    if (a.waiting > 0) events.push("waiting");
    if (a.cold < 0) events.push("lessCold");
    if (a.mixed) events.push("mixedSignals");
    if (!hypothetical && a.opposed > 0) events.push("opposition");
    if (!hypothetical && a.opposed < 0) events.push("oppositionEnded");
    if (!hypothetical && /da chia tay|chia tay roi/.test(a.q))
      events.push("separated");
    return {
      index,
      raw,
      correction,
      switchPerson,
      time,
      events,
      intent: a.intent,
      person: person || a.person,
      names,
      signal: signal?.id,
      hypothetical,
      feelings: remember([raw]).feelings,
      goals: remember([raw]).goals,
      question: raw.includes("?"),
      topic: a.topic,
      superseded: false,
    };
  });
  let start = 0;
  for (const t of turns) {
    if (t.switchPerson) start = t.index;
    if (t.correction && t.index > start) {
      let j = t.index - 1;
      while (j > start && turns[j].question && !turns[j].events.length) j--;
      turns[j].superseded = true;
    }
  }
  const active = turns.slice(start).filter((t) => !t.superseded);
  const memory = remember(active.map((t) => t.raw));
  const current = active.at(-1)!;
  for (const t of active)
    for (const name of t.names)
      if (!memory.people.includes(name)) memory.people.push(name);
  const a = analyze(current.raw, start ? "" : s.topic);
  const events = new Set<string>();
  for (const t of active)
    for (const e of t.events) {
      if (e === "oppositionEnded") events.delete("opposition");
      if (e === "opposition") events.delete("oppositionEnded");
      if (e === "selfInvited") events.delete("invited");
      if (e === "waiting") events.delete("stopWaiting");
      if (e === "stopWaiting") events.delete("waiting");
      if (e === "lessCold") events.delete("mixedSignals");
      if (e === "mixedSignals") events.delete("lessCold");
      events.add(e);
    }
  const first = analyze(active[0].raw, start ? "" : s.topic);
  const lens: Lens = events.has("stopWaiting")
    ? "stop"
    : events.has("lessCold")
      ? "changed"
      : detect(first.q, first.i, first);
  const topics = [
    ...new Set([
      ...memory.topics,
      ...active.map((t) => t.topic).filter(Boolean),
    ]),
  ];
  const related = topics.includes("Học tập") && topics.includes("Gia đình");
  const drawn = s.picked.map((d, i) => ({ ...info(d), role: s.roles[i] }));
  const priority = [
    "Hiện tại",
    "Trọng tâm",
    "Hôm nay",
    "Kết nối",
    "Trở ngại",
    "Dấu hiệu nên quan sát",
    "Điều cần xác minh",
    "Làm rõ",
  ];
  const edges = drawn.flatMap((x, i) =>
    drawn.slice(i + 1).map((y) => {
      const relation =
        x.group >= 0 && (x.group ^ 1) === y.group
          ? "contrast"
          : x.key === y.key || (x.group >= 0 && x.group === y.group)
            ? "reinforce"
            : x.s === y.s
              ? "sameSuit"
              : "complement";
      return { from: x.id, to: y.id, relation };
    }),
  );
  const central = drawn
    .map((x) => ({
      x,
      score:
        (priority.includes(x.role) ? 15 - priority.indexOf(x.role) : 0) +
        (x.s === 0 ? 1 : 0) +
        edges.filter(
          (e) =>
            (e.from === x.id || e.to === x.id) && e.relation !== "complement",
        ).length,
    }))
    .sort((x, y) => y.score - x.score)[0].x;
  const explained = s.messages.filter((_, i) => i % 2 === 0);
  const unanswered = explained
    .at(-1)
    ?.match(/[^.!?\n]+\?/g)
    ?.at(-1)
    ?.trim();
  const focus =
    related && lens !== "stop" && first.i !== 1 ? "studyFamily" : lens;
  return {
    turns,
    active,
    memory,
    current,
    a,
    lens: focus as Lens,
    events: [...events],
    topics,
    central,
    drawn,
    edges,
    explained,
    unanswered,
    relationships: memory.people.map((person) => ({
      person,
      relation:
        person === "gia đình"
          ? "người thân"
          : person === "người yêu cũ"
            ? "đã từng yêu"
            : "chưa xác định",
    })),
    question: current.raw,
    need: lenses[focus][2],
    alternatives: lenses[focus][1],
    unknowns:
      first.i < 3
        ? ["suy nghĩ và ý định của người khác"]
        : ["kết quả tương lai"],
    assumptionsToAvoid: [
      "đồng nhất cảm xúc với dữ kiện",
      "biến biểu tượng thành dự báo",
    ],
  };
}
export type Plan = ReturnType<typeof sessionPlan>;
export type Reading = Plan["central"];
