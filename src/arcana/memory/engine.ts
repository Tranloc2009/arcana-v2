import { analyze, type Session } from "../engine";
import {
  actor,
  extract,
  ledger,
  type History,
  type Episode,
  type Attribute,
} from "./records";
import { fold } from "../context";
import { compose } from "../narrative/composer";
import type { Corpus } from "../corpus";
import { sentences } from "../narrative/repetition";

const personal = (topic: string) =>
  ["Tình yêu", "Mối quan hệ", "Người yêu tương lai"].includes(topic);
const related = (a: string, b: string) =>
  a === b ||
  (personal(a) && personal(b) && ![a, b].includes("Người yêu tương lai"));
const topicFor = (q: string, fallback: string) => {
  const a = analyze(q, fallback);
  return a.topic || fallback;
};
// Store fingerprints of prior suggestions, never reinterpret a reader's words as user evidence.
import { fingerprint } from "./fingerprint";
type Match = {
  source: string;
  slot: string;
  value: string;
  label: string;
  score: number;
  conflict: boolean;
};
export type Recall = {
  matches: Match[];
  currentFacts: string[];
  facts: string[];
  priorAdvice: string[];
  bridge: string;
  ask: string;
  confirmed: boolean;
  replace: boolean;
  previousQuestion?: string;
};
const idOf = (s: Session, turn: number) => s.id + "@" + turn;
export function identify(
  rows: History,
  s: Session,
  text: string,
  turn: number,
) {
  const who = actor(text),
    q = fold(text);
  const inSession = rows.filter((r) => r.session === s.id && r.turn < turn);
  const last = inSession.at(-1);
  let topic = topicFor(text, last?.topic || s.topic);
  if (
    last &&
    (!analyze(text).ranks[0].score ||
      /^(dung|phai|van la|khong dung|khong phai|toi noi nham|dinh chinh)\b/.test(
        q,
      ))
  )
    topic = last.topic;
  if (
    who.relation &&
    ["ex", "partner", "crush"].includes(who.relation) &&
    !["Gia đình", "Tình bạn"].includes(topic)
  )
    topic = "Tình yêu";
  if (
    last?.topic === "Học tập" &&
    topic === "Gia đình" &&
    /hoc|viec lam|xin viec|hoc phi|chi phi|dau ra|dong y|phan doi|ngan can|thu nhap/.test(
      q,
    )
  )
    topic = last.topic;
  if (!topic && who.relation) topic = "Mối quan hệ";
  if (
    last &&
    /^(toi|minh|em|tui) (?:rat |cam thay |thay |van |khong con )?(buon|nhe nhom|lo lang|met moi|so|tui than|that vong|ap luc|ghen|vui|bat an)$/.test(
      q,
    )
  )
    topic = last.topic;
  const next = "person:" + idOf(s, turn);
  const nodes = ledger(rows).graph;
  const valid =
    last?.pending?.filter((id) => nodes.some((n) => n.to === id)) || [];
  const yes =
    /^(dung|dung roi|phai|phai roi|vang|uh|u|ok|van la|chinh la|nguoi cu do|dung nguoi)\b/.test(
      q,
    );
  const no = /^(?:(?:khong|ko|k|sai)$|(?:nguoi khac|khong phai)\b)/.test(q);
  const number = q.match(
    /^(?:nguoi|so|chon|nguoi so|dung nguoi so|dung so|nguoi thu) ?(\d+)\b/,
  );
  const same = last?.pending?.[number ? Number(number[1]) - 1 : 0];
  const explicit =
    /\b(lan truoc|hom truoc|phien truoc|lan truoc do|van la|tung ke|nguoi cu do|nhu cu)\b/.test(
      q,
    );
  const prior = nodes.find((n) => n.to === same);
  const agree = (!who.name || prior?.names.includes(who.name)) && !who.distinct;
  if (
    valid.length &&
    ((yes && valid.length === 1) || number) &&
    valid.includes(same!) &&
    agree
  )
    return {
      topic: last!.topic,
      person: same!,
      relation: last!.relation,
      name: who.name,
      link: "confirmed" as const,
      resolve: last!.person,
    };
  const newPerson = who.distinct || !!(last?.pending && no);
  if (last?.pending && newPerson && !who.name)
    return {
      topic: last.topic,
      person: last.person,
      relation: last.relation,
      name: "",
      link: "new" as const,
      resolve: last.person,
    };
  if (
    !personal(topic) &&
    !who.name &&
    !(topic === "Tình bạn" && who.relation) &&
    !(last && last.link !== "self" && topic === last.topic && !who.distinct)
  ) {
    return {
      topic,
      person: "self:" + topic,
      relation: "self",
      name: "",
      link: "self" as const,
    };
  }
  const currentNode = nodes.find((n) => n.to === last?.person);
  const sameName =
    !who.name ||
    currentNode?.names.includes(who.name) ||
    last?.name === who.name;
  const sameRole =
    !who.relation ||
    who.relation === "person" ||
    last?.relation === who.relation ||
    currentNode?.relations.includes(who.relation);
  if (
    last &&
    !newPerson &&
    sameName &&
    sameRole &&
    last.link !== "self" &&
    related(last.topic, topic)
  ) {
    return {
      topic: last.topic,
      person: last.person,
      relation: who.relation || last.relation,
      name: who.name,
      link: last.pending ? ("unresolved" as const) : ("same-session" as const),
      pending: last.pending,
    };
  }
  const known = [
    ...new Set(
      rows
        .filter((r) => !r.pending && related(r.topic, topic))
        .map((r) => r.person)
        .reverse(),
    ),
  ]
    .reverse()
    .map((id) => nodes.find((n) => n.to === id))
    .filter((n): n is (typeof nodes)[number] => !!n)
    .filter((n) =>
      who.name
        ? n.names.includes(who.name)
        : who.relation === "person" ||
          !who.relation ||
          n.relations.includes(who.relation) ||
          n.relations.every((t) => t === "person"),
    );
  const matches =
    !newPerson && (who.name || who.relation || explicit)
      ? known.slice(-5).reverse()
      : [];
  // No fuzzy name joins. Even identical first names require continuity or confirmation.
  if (
    explicit &&
    matches.length === 1 &&
    who.name &&
    matches[0].names.includes(who.name)
  ) {
    return {
      topic,
      person: matches[0].to,
      relation: who.relation,
      name: who.name,
      link: "confirmed" as const,
    };
  }
  return {
    topic,
    person: next,
    relation: who.relation || "person",
    name: who.name,
    link: matches.length ? ("unresolved" as const) : ("new" as const),
    pending: matches.length ? matches.map((n) => n.to) : undefined,
  };
}

function applyChanges(rows: History, row: Episode) {
  if (row.pending) return;
  for (const prior of rows) {
    if (
      prior === row ||
      prior.person !== row.person ||
      prior.pending ||
      !related(prior.topic, row.topic)
    )
      continue;
    for (const f of prior.facts) {
      if (f.state !== "active") continue;
      if (
        row.facts.some(
          (x) =>
            x.slot === f.slot ||
            (["resigned", "startedJob"].includes(x.value) &&
              f.slot === "jobPlan") ||
            (x.value === "oppositionEnded" && f.slot === "concern"),
        )
      ) {
        f.state = "superseded";
        f.replacedBy = row.id;
      }
    }
  }
}
export function erase(rows: History, id: string) {
  const remaining = rows.filter((r) => r.id !== id);
  const persons = new Set(
    remaining.filter((t) => !t.pending).map((t) => t.person),
  );
  for (const r of remaining) {
    if (r.pending && r.pending.some((t) => !persons.has(t))) r.pending = [];
    for (const f of r.facts) if (f.replacedBy === id) delete f.replacedBy;
  }
  return remaining;
}
export function correct(
  rows: History,
  id: string,
  text: string,
  now = Date.now(),
) {
  const old = rows.find((r) => r.id === id);
  if (!old || !text.trim() || text.length > 1000)
    throw Error("Không tìm thấy mục hoặc nội dung trống.");
  const who = actor(text);
  const topic = topicFor(text, old.topic);
  const changed =
    old.name !== who.name ||
    who.distinct ||
    !related(old.topic, topic) ||
    !!(
      who.relation &&
      who.relation !== "person" &&
      who.relation !== old.relation
    );
  const row: Episode = {
    ...old,
    ...extract(text, true),
    text: text.trim(),
    edited: now,
    corrected: true,
    advice: [],
    name: who.name,
    topic,
    relation: who.relation || (changed ? "person" : old.relation),
    person: changed ? "edit:" + id + ":" + now : old.person,
    link: changed ? "new" : old.link,
    pending: changed ? undefined : old.pending,
  };
  const rest = erase(rows, id);
  applyChanges(rest, row);
  return [...rest, row];
}
const slots: Record<string, string[]> = {
  contact: ["invitation", "warmth", "wait"],
  invitation: ["contact", "wait"],
  warmth: ["contact"],
  relationship: ["wait", "contact"],
  wait: ["invitation", "contact", "relationship"],
  family: ["concern", "studyPlan"],
  concern: ["family", "studyPlan"],
  job: ["jobPlan"],
  jobPlan: ["job"],
  studyPlan: ["family", "concern"],
  emotion: ["emotion"],
};
function rank(rows: History, row: Episode, request: Episode) {
  const current = new Map(request.facts.map((x) => [x.slot, x.value]));
  const q = fold(request.text);
  const tokens = new Set(
    q
      .split(" ")
      .filter(
        (t) =>
          t.length > 2 &&
          !/^(toi|minh|muon|nguoi|khong|van|nhung|cung|hom|nay|chuyen|ban)$/.test(
            t,
          ),
      ),
  );
  const ranked: Match[] = [];
  for (const e of rows) {
    if (
      e.pending ||
      e.session === row.session ||
      e.person !== row.person ||
      !related(e.topic, row.topic)
    )
      continue;
    const age = Math.max(0, row.at - (e.edited ?? e.at)) / 86400000;
    for (const f of e.facts) {
      if (f.state !== "active") continue;
      const conflict = current.has(f.slot) && current.get(f.slot) !== f.value;
      const linked = slots[f.slot]?.some((s) => current.has(s));
      const lexical = new Set(
        fold(e.text)
          .split(" ")
          .filter((w) => tokens.has(w)),
      ).size;
      const pertinent =
        conflict ||
        linked ||
        current.has(f.slot) ||
        lexical >= 2 ||
        (personal(row.topic) &&
          /tinh cam|thich|quan tam|chu dong|hen|cho |doi |nguoi ay|nguoi nay|lien lac|lam gi|tiep tuc/.test(
            q,
          )) ||
        (row.topic === "Học tập" &&
          /nganh|gia dinh|bo me|ba me|hoc phi/.test(q)) ||
        (row.topic === "Sự nghiệp" &&
          /nghi viec|cong ty|chuyen viec|tiep tuc lam/.test(q)) ||
        (row.topic === "Gia đình" &&
          /phan doi|ngan can|dong y|thuyet phuc/.test(q)) ||
        /lan truoc|tung ke|hom truoc|con nho/.test(q);
      if (
        !pertinent ||
        (age > 180 && !(conflict || linked || /lan truoc|tung ke/.test(q)))
      )
        continue;
      if (
        f.slot === "emotion" &&
        !current.has("emotion") &&
        !/cam xuc|cam thay|lan truoc|con nho/.test(q)
      )
        continue;
      const score =
        30 +
        Number(e.topic === row.topic) * 8 +
        Number(e.intent === request.intent) * 5 +
        Math.min(lexical, 4) * 2 +
        15 / (1 + age / 30) +
        Number(f.certainty === "confirmed") * 10 +
        Number(conflict) * 24 +
        Number(linked) * 13 +
        Number(current.has(f.slot)) * 5;
      ranked.push({
        source: e.id,
        slot: f.slot,
        value: f.value,
        label: f.label,
        score,
        conflict,
      });
    }
  }
  return ranked.sort((a, b) => b.score - a.score);
}
function clarification(rows: History, row: Episode) {
  const nodes = ledger(rows).graph;
  const names = (row.pending || []).map((id, i) => {
    const n = nodes.find((n) => n.to === id);
    const when = rows.filter((x) => x.person === id).at(-1)?.at;
    return (
      i +
      1 +
      ". " +
      (n?.names[0] || "Người từng nhắc") +
      (when
        ? " (" +
          (i === 0 ? "gần nhất, " : "") +
          new Date(when).toLocaleDateString("vi-VN") +
          ")"
        : "")
    );
  });
  if (names.length === 1)
    return (
      "Bạn đang nói về " +
      (nodes.find((n) => n.to === row.pending![0])?.names[0] ||
        "người đã nhắc lần trước") +
      " hay một người khác? Bạn có thể trả lời “đúng” hoặc “người khác”."
    );
  return names.length
    ? "Bạn đang nhắc đến ai? " +
        names.join(" · ") +
        ". Trả lời “số 1”, “số 2” hoặc “người khác”."
    : "Bạn có thể nói rõ mình đang nhắc tới ai không?";
}
function contrast(
  hit: Match | undefined,
  request: Episode,
  previousQuestion?: string,
) {
  if (!hit)
    return previousQuestion
      ? "Bạn từng hỏi điều này. Từ đó đến nay có điều gì làm bạn nghiêng về một lựa chọn hơn chưa?"
      : "";
  const fact = request.facts.find((f) => f.slot === hit.slot);
  const v = request.facts.map((x) => x.value);
  const prefix =
    (hit.label.startsWith("bạn ") ? "Trước đây, " : "Bạn từng kể ") +
    hit.label +
    ". ";
  if (request.corrected && fact)
    return (
      "Mình sẽ dùng chi tiết bạn vừa đính chính rằng " +
      fact.label +
      ", và bỏ cách hiểu cũ."
    );
  if (hit.value === fact?.value)
    return (
      "Bạn từng kể " +
      hit.label +
      ". Lần này bạn vẫn nhắc đến điều đó. Bạn muốn giữ điều gì và muốn thay đổi điều gì trong hoàn cảnh này?"
    );
  if (hit.value === "waiting" && v.includes("stopWaiting"))
    return "Trước đây bạn còn muốn chờ. Giờ bạn đã nói không muốn chờ nữa. Bạn không cần đợi họ thay đổi mới được sắp xếp lại cuộc sống của mình.";
  if (hit.value === "stopWaiting" && v.includes("waiting"))
    return "Bạn từng quyết định dừng chờ. Bây giờ bạn muốn cân nhắc lại. Điều gì ở hoàn cảnh hiện tại đã khác so với lúc bạn quyết định dừng?";
  if (hit.value === "lowInitiative" && v.includes("invited"))
    return (
      prefix +
      "Lần này họ lại mở lời hẹn. Đó là một thay đổi ở cách họ bắt chuyện. Còn việc hai người mong gì ở nhau thì lời mời này chưa trả lời được."
    );
  if (hit.value === "stopWaiting" && v.includes("invited"))
    return (
      prefix +
      "Một lời mời mới không buộc bạn phải để ngỏ kế hoạch của mình. Bạn có thể nhận lời gặp mà vẫn giữ giới hạn ấy."
    );
  if (hit.value === "keepStudy" && v.includes("switchStudy"))
    return (
      prefix +
      "Giờ bạn muốn chuyển ngành. Nếu vẫn được tiếp tục học nhưng đổi hẳn nội dung mỗi ngày, bạn muốn giữ lại phần nào của ngành cũ?"
    );
  if (hit.value === "initiative" && v.includes("invited"))
    return (
      prefix +
      "Lời mời lần này cụ thể hơn một tin nhắn. Bạn có thực sự muốn gặp, hay điều làm bạn vui nhất là lần này họ đã mở lời?"
    );
  if (hit.value === "waiting" && v.includes("invited"))
    return (
      prefix +
      "Giờ đã có lời hẹn. Điều bạn chờ là một cơ hội gặp nhau hay một câu trả lời rõ hơn về tình cảm của họ?"
    );
  if (hit.value === "stayJob" && v.includes("resigned"))
    return (
      prefix +
      "Việc bạn vừa kể cho thấy kế hoạch đã đổi. Điều gì khiến bạn quyết định rời đi?"
    );
  if (hit.value === "familyCareer" && v.includes("oppositionEnded"))
    return (
      prefix +
      "Khi gia đình đã bớt phản đối, điều cần kiểm tra tiếp là công việc thực tế sau khi học xong có hợp với bạn không."
    );
  if (hit.conflict && fact)
    return (
      prefix +
      "Còn lần này, " +
      fact.label +
      ". " +
      (hit.slot === "emotion"
        ? "Có khoảnh khắc nào bạn nhận ra cảm giác ấy đã đổi khác không?"
        : "Với thay đổi này, bước nào trong kế hoạch cũ còn phù hợp?")
    );
  if (hit.value === "stopWaiting")
    return (
      prefix +
      "Nếu đó vẫn là lựa chọn của bạn, mình sẽ giữ mốc ấy khi nhìn vào chuyện hiện tại."
    );
  if (hit.slot === "emotion")
    return prefix + "Cảm giác đó còn đúng với bạn lúc này không?";
  return (
    prefix + "Chi tiết ấy còn đúng ở thời điểm này hay đã có điều gì khác đi?"
  );
}
export function recall(rows: History, row: Episode, request: Episode): Recall {
  const relatedRows = rows.filter(
    (r) =>
      r.session !== row.session &&
      !r.pending &&
      r.person === row.person &&
      related(r.topic, row.topic),
  );
  const priorAdvice = relatedRows.slice(-12).flatMap((e) => e.advice);
  const matches = row.pending ? [] : rank(rows, row, request);
  const previousQuestion = relatedRows
    .filter(
      (r) =>
        r.question &&
        fold(r.text) === fold(request.text) &&
        !relatedRows.some(
          (later) =>
            later.at > r.at &&
            later.facts.some((f) =>
              ["wait", "studyPlan", "job", "jobPlan", "relationship"].includes(
                f.slot,
              ),
            ),
        ),
    )
    .at(-1)?.id;
  const confirmed = row.link === "confirmed";
  const used = matches.filter(
    (m) => !m.conflict && !request.facts.some((f) => f.slot === m.slot),
  );
  const active = new Set(
    rows
      .filter(
        (t) =>
          t.session === row.session && t.person === row.person && !t.pending,
      )
      .flatMap((t) =>
        t.facts.filter((f) => f.state === "active").map((f) => f.slot),
      ),
  );
  const facts = used.filter((m) => !active.has(m.slot)).map((m) => m.value);
  const top = matches[0];
  const bridge = contrast(top, request, previousQuestion);
  return {
    matches,
    currentFacts: row.pending ? [] : request.facts.map((f) => f.value),
    facts,
    priorAdvice,
    bridge,
    previousQuestion,
    confirmed,
    ask: row.pending ? clarification(rows, row) : "",
    replace:
      !!bridge && !!(confirmed || matches[0]?.conflict || request.facts.length),
  };
}

export function advance(
  rows: History,
  s: Session,
  follow = "",
  corpus?: Corpus,
  now = Date.now(),
) {
  const text = follow || s.question;
  const turn = follow ? Math.floor((s.messages.length + 1) / 2) : 0;
  const id = idOf(s, turn);
  if (
    s.daily ||
    analyze(text).boundary ||
    (!follow && s.messages.length > 0) ||
    rows.some((e) => e.id === id)
  )
    return { result: compose(s, follow, corpus), rows };
  const identity = identify(rows, s, text, turn);
  const { resolve, ...link } = identity;
  const row: Episode = {
    id,
    session: s.id,
    turn,
    at: now,
    text,
    source: "user",
    ...extract(text),
    ...link,
    reading: { spread: s.spread, cards: s.picked, roles: s.roles },
    advice: [],
  };
  const unresolved = resolve
    ? rows.filter(
        (r) => r.session === s.id && r.person === resolve && r.pending,
      )
    : [];
  const request = row.facts.length
    ? row
    : unresolved.filter((r) => r.facts.length).at(-1) ||
      unresolved.at(-1) ||
      row;
  const memory = recall(rows, row, request);
  if (resolve && row.link === "new")
    memory.bridge =
      "Mình sẽ tách câu chuyện này khỏi người trước. Bạn muốn làm rõ nhất điều gì giữa hai người?";
  if (resolve && row.link === "new") memory.replace = true;
  if (!row.pending) {
    for (const r of unresolved) {
      r.pending = undefined;
      r.person = row.person;
      r.link = row.link;
      applyChanges(
        rows.filter((t) => t.session !== r.session || t.turn < r.turn),
        r,
      );
    }
    applyChanges(rows, row);
  }
  const result = compose(s, follow, corpus, false, memory);
  row.advice = sentences(result.text).map(fingerprint);
  return { result, rows: [...rows, row], memory };
}
