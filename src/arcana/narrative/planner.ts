import type { Argument } from "./argument";
import type { Session } from "../engine";
import { relation } from "./crossCards";
import type { Interpretation } from "./interpret";
import { application, consequence } from "./applications";
export type Segment = {
  kind: string;
  text: string;
  cardIds: number[];
  turns: number[];
  fragments: string[];
};
export function segment(
  a: Argument,
  kind: string,
  text: string,
  items: Interpretation[] = [],
  sources: string[] = [],
  turns = a.core.turns,
): Segment {
  return {
    kind,
    text,
    cardIds: items.map((x) => x.card.id),
    turns,
    fragments: [...items.map((x) => x.fragment), ...sources],
  };
}
function cap(s: string) {
  return s[0].toUpperCase() + s.slice(1);
}
function link(item: Interpretation, context: string, prior?: Interpretation) {
  const c = item.card,
    name = c.name;
  const adjacent = prior ? relation(prior.mode, item.mode) : "";
  const move =
    adjacent === "tension"
      ? "Nhưng "
      : adjacent === "echo"
        ? "Cũng theo hướng ấy, "
        : "";
  const role = item.phase;
  if (role === "origin")
    return [
      "Nhìn lại " + context + ", mình sẽ bắt đầu từ " + name + ". ",
      name + " đưa mình trở lại điểm khởi đầu của " + context + ". ",
      "Đọc " +
        name +
        " ở phần quá khứ, mình nghĩ đến một điều có thể vẫn ảnh hưởng tới " +
        context +
        ". ",
    ][item.mode % 3];
  if (role === "outcome")
    return [
      move + name + " cho thấy điều còn có thể thay đổi. ",
      "Nếu nhịp hiện tại tiếp diễn, " +
        name +
        " là lời nhắc về hệ quả có thể xảy ra. ",
      "Đến " + name + ", câu hỏi chuyển sang việc bạn còn làm được gì. ",
    ][item.mode % 3];
  if (role === "risk")
    return "Điểm dễ vướng ở " + context + " hiện ra qua " + name + ". ";
  if (role === "advice")
    return name + " chuyển trọng tâm sang việc bạn có thể làm. ";
  return (
    move +
    name +
    " ở vị trí " +
    c.role.toLowerCase() +
    " bổ sung một góc khác. "
  );
}
export function planNarrative(a: Argument, s: Session) {
  const { core, network: n, cards, feeling, evidence } = a,
    pivot = n.pivot;
  const short = s.depth === 0,
    deep = s.depth === 2,
    axis = "axis:" + core.subject;
  const out: Segment[] = [];
  const emit = (
    kind: string,
    text: string,
    items: Interpretation[] = [],
    sources = [axis],
  ) =>
    out.push(
      segment(a, kind, text, items, [
        ...sources,
        ...items.map((x) => "operator:" + x.card.id + "-" + Number(x.card.rev)),
        ...items
          .filter(
            (x) =>
              consequence(core, x.mode) &&
              text.includes(consequence(core, x.mode)!),
          )
          .map((x) => "application:" + core.topic + ":" + x.mode),
      ]),
    );
  const hasDetail = evidence && core.turns.includes(evidence.turn);
  if (hasDetail && !short)
    out.push(
      segment(
        a,
        "fact",
        "Bạn kể “" + evidence.text + "”.",
        [],
        ["input:clause"],
        [evidence.turn],
      ),
    );
  if (
    feeling &&
    core.turns.includes(feeling.turn) &&
    !a.issue.toLowerCase().includes(feeling.name) &&
    !evidence?.text.includes(feeling.name)
  ) {
    const line = "Bạn nói mình " + feeling.name + ".";
    out.push(
      segment(a, "emotion", line, [], ["emotion:explicit"], [feeling.turn]),
    );
  }
  const distinction =
    "Có thể " + core.left + ", cũng có thể " + core.right + ".";
  const first =
    core.lens === "stop"
      ? a.issue
      : s.style === 2 && !core.detail
        ? core.alternative
        : s.style === 4 && !core.detail
          ? distinction
          : a.issue;
  emit("question", first);
  const anchor = pivot.card;
  const contextual = consequence(core, pivot.mode);
  const order =
    s.style === 2 || s.style === 4
      ? [pivot, ...cards.filter((t) => t !== pivot)]
      : cards;
  const contrast = first === a.issue ? core.alternative : a.issue;
  if (!short && s.style === 4 && first !== distinction)
    emit("alternative", contrast);
  for (const [i, item] of order.entries()) {
    const c = item.card,
      central = item === pivot;
    const image = "hình ảnh " + c.symbol + " trên lá " + c.name;
    const role = "role:" + c.role;
    let body = "";
    if (short) body = c.name + " nhắc bạn " + item.verb + ".";
    else if (central) {
      const lead =
        s.style === 1
          ? "Khi nghĩ đến " + core.subject + ", mình dừng lại ở " + image + ". "
          : s.style === 2
            ? "Mấu chốt nằm ở " + c.name + ". "
            : s.style === 3
              ? "Phần bạn còn có thể tác động hiện ra rõ nhất ở " +
                c.name +
                ". "
              : s.style === 4
                ? "Mình lấy " +
                  c.name +
                  " ở vị trí " +
                  c.role.toLowerCase() +
                  " làm điểm đối chiếu. "
                : "Điều khiến mình dừng lại ở " +
                  c.name +
                  " là " +
                  c.symbol +
                  ". ";
      body = lead + (contextual || c.meaning);
      if (deep && !n.other) body += " " + cap(item.verb) + ".";
    } else {
      const next =
        item.adapted && item.mode !== pivot.mode
          ? consequence(core, item.mode)
          : item.phase === "outcome" &&
              item.mode !== pivot.mode &&
              item.mode !== 3
            ? consequence(core, item.mode)
            : undefined;
      body =
        link(item, core.subject, order[i - 1]) +
        (next ??
          (item.adapted && (item.phase === "outcome" || s.style === 2)
            ? application(core, item.mode)
            : item.adapted
              ? "Bạn có thể " + item.verb + "."
              : c.meaning));
      if (
        !body.includes(item.verb) &&
        ((item.phase === "advice" && cards.length !== 3) ||
          (deep &&
            s.style !== 2 &&
            item.phase === "origin" &&
            item !== n.other))
      )
        body += " " + cap(item.verb) + ".";
      if (i > 2)
        body =
          c.name +
          " ở vị trí " +
          c.role.toLowerCase() +
          " nhắc bạn " +
          item.verb +
          ".";
    }
    emit("card", body, [item], [role, axis]);
  }
  if (!short && s.style !== 4 && first !== distinction)
    emit("alternative", contrast);
  if (!short && cards.length > 1) {
    const pair = n.other!;
    const past = cards[0],
      future = cards.at(-1)!;
    const support = cards.filter((c) => c !== pivot && c.mode === pivot.mode);
    const tensions = cards.filter(
      (c) => c !== pivot && relation(c.mode, pivot.mode) === "tension",
    );
    const rest = cards.filter(
      (c) => c !== pivot && !support.includes(c) && !tensions.includes(c),
    );
    const names = (xs: Interpretation[]) =>
      xs.map((c) => c.card.name).join(", ");
    const lines = [
      anchor.name + " nhắc bạn " + pivot.verb + ".",
      support.length
        ? "Cùng hướng với " +
          anchor.name +
          ", " +
          names(support) +
          " củng cố cách đọc ấy. " +
          cap(support[0].verb) +
          "."
        : "",
      tensions.length
        ? "Còn " +
          names(tensions) +
          " đặt ra một giới hạn. Bạn cũng cần " +
          tensions[0].verb +
          "."
        : "",
      rest.length
        ? names(rest) +
          " giúp kiểm tra cách hiểu này từ những góc khác nhau. " +
          cap(rest.at(-1)!.verb) +
          "."
        : "",
    ].filter(Boolean);
    const relationText = n.counter
      ? "Hai cách đọc này có thể cùng đúng ở hai thời điểm. "
      : n.ally
        ? "Hai lá cùng nhấn vào một lựa chọn. "
        : "";
    const joining =
      cards.length === 3 && past !== pivot && future !== pivot
        ? [
            "Đặt " +
              past.card.name +
              " cạnh " +
              anchor.name +
              ", mình sẽ ưu tiên việc " +
              pivot.verb +
              ". " +
              future.card.name +
              " đưa ra một cách thử. " +
              cap(future.verb) +
              ".",
            "Đọc " +
              past.card.name +
              " cùng " +
              anchor.name +
              ", mình nghiêng về việc " +
              pivot.verb +
              ". " +
              (n.counter ? "Dù vậy, " : "") +
              future.card.name +
              " còn nhắc bạn " +
              future.verb +
              ".",
            "Nếu chỉ nhìn " +
              past.card.name +
              ", có thể bạn sẽ muốn " +
              past.verb +
              ". " +
              anchor.name +
              " lại đặt trọng tâm vào việc " +
              pivot.verb +
              ". Với " +
              future.card.name +
              ", thử " +
              future.verb +
              ".",
            "Bạn có thể bắt đầu từ " +
              anchor.name +
              " bằng cách " +
              pivot.verb +
              ". Đặt bên cạnh " +
              past.card.name +
              ", " +
              future.card.name +
              " cho thêm một hướng đi là " +
              future.verb +
              ".",
            "Để hiểu " +
              anchor.name +
              ", hãy đối chiếu " +
              past.card.name +
              " với " +
              future.card.name +
              ". " +
              relationText +
              cap(pivot.verb) +
              ". Sau đó, bạn sẽ có thêm căn cứ để " +
              future.verb +
              ".",
          ][s.style]
        : lines.join(" ");
    emit("synthesis", joining.replace(/thử thử/g, "thử"), cards, [
      "relation:" + relation(pivot.mode, pair.mode),
      axis,
    ]);
  }
  emit(
    "positions",
    cards.map(({ card: c }) => c.role + " · " + c.label).join("   /   "),
    cards,
  );
  const specific = [
    "stop",
    "wait",
    "changed",
    "studyFamily",
    "rejection",
    "jealous",
    "unseen",
    "lettingGo",
  ].includes(core.lens);
  const probe = application(core, pivot.mode);
  const ask =
    core.detail || specific || out.some((x) => x.text.includes(probe))
      ? core.ask
      : probe;
  if (deep && s.style === 3 && !core.detail) emit("action", core.action);
  if (
    deep &&
    cards.length >= 3 &&
    out
      .map((x) => x.text)
      .join(" ")
      .split(/\s+/).length < 175 &&
    core.action !== ask &&
    !out.some((x) => x.text === core.action)
  )
    emit("action", core.action);
  emit("questionEnd", ask, ask === probe ? [pivot] : [], [
    axis,
    "probe:" + pivot.mode,
  ]);
  return out;
}
