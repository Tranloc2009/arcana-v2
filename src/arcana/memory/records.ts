import { analyze, type Session } from "../engine";
import { fold } from "../context";

export type Attribute = {
  slot: string;
  value: string;
  label: string;
  certainty: "reported" | "confirmed";
  state: "active" | "superseded";
  replacedBy?: string;
};
export type Episode = {
  id: string;
  session: string;
  turn: number;
  at: number;
  edited?: number;
  text: string;
  topic: string;
  intent: string;
  relation: string;
  name: string;
  person: string;
  pending?: string[];
  link: "new" | "same-session" | "confirmed" | "unresolved" | "self";
  source: "user";
  time: string;
  question: boolean;
  corrected: boolean;
  facts: Attribute[];
  reading: { spread: string; cards: Session["picked"]; roles: string[] };
  advice: string[];
};
export type History = Episode[];
export type Actor = { name: string; relation: string; distinct: boolean };
const family = /\b(bo me|ba me|cha me|gia dinh|phu huynh|nguoi nha)\b/;
export function actor(raw: string): Actor {
  const q = fold(raw);
  const name =
    raw
      .normalize("NFC")
      .replace(/^(Anh|Chị|Em|Bạn|Crush|Nyc|Người|Ex) /, (w) => w.toLowerCase())
      .match(
        /(?:^|[\s,])(?:anh|chị|em|bạn|với|về|tên|là|crush|nyc|ex|người yêu cũ|người yêu)\s+(\p{Lu}\p{Ll}{1,16})(?=\s|[.,!?]|$)/u,
      )?.[1] ||
    raw.match(
      /^(\p{Lu}\p{Ll}{1,16}) (?=(?:vừa|đã|không|nhắn|rủ|bảo|lại|chủ động|hẹn|nói|thích|ít|luôn|vẫn) )/u,
    )?.[1] ||
    "";
  const valid =
    /^(Tôi|Mình|Em|Họ|Anh|Chị|Bạn|Bả|Ổng|Crush|Nyc|Ngta|Ny|Ex|Tui|Nay|Hôm|Mới|Tớ|Chúng|Dạo|Mọi|Mẹ|Tớ|Con|Người|Hôm|Ông|Bố|Ba|Cha|Mẹ|The|Tarot|Kiếm|Cốc|Gậy|Tiền|Mặt|Hai|Tình|Điều|Đó|Sếp|Lá)$/u.test(
      name,
    )
      ? ""
      : name;
  const relation = /\b(nyc|ex|nguoi yeu cu|tinh cu|nguoi cu)\b/.test(q)
    ? "ex"
    : /\b(crush|cr|yeu tham)\b/.test(q)
      ? "crush"
      : /\b(ny|nguoi yeu|ban trai|ban gai|vo toi|chong toi)\b/.test(q)
        ? "partner"
        : /\b(nguoi ay|anh ay|co ay|ban ay|ong|ngta|nguoi ta|ho|nguoi nay|nguoi khac|nguoi moi)\b/.test(
              q,
            ) ||
            /(^|\s)(bả|ổng)(\s|[.,!?]|$)/iu.test(raw) ||
            valid
          ? "person"
          : "";
  return {
    name: valid,
    relation,
    distinct:
      /\b(nguoi khac|nguoi moi|ban khac|crush moi|khong phai nguoi|khac cung ten|trung ten|khac ten|khong dung nguoi)\b/.test(
        q,
      ),
  };
}
export function extract(text: string, edited = false) {
  const q = fold(text);
  const a = analyze(text);
  const facts: Attribute[] = [];
  const corrected =
    /\b(dinh chinh|noi nham|sua lai|thuc ra|that ra|minh nham|toi nham|y toi la)\b/.test(
      q,
    );
  const add = (slot: string, value: string, label: string) => {
    const i = facts.findIndex((f) => f.slot === slot);
    if (i >= 0) facts.splice(i, 1);
    facts.push({
      slot,
      value,
      label,
      state: "active",
      certainty: corrected || edited ? "confirmed" : "reported",
    });
  };
  const question =
    text.includes("?") ||
    /\b(co nen|nen lam gi|lieu|tai sao|vi sao|lam the nao|sao vay|khong biet|ra sao)\b/.test(
      q,
    );
  const time =
    text.match(
      /hôm qua|hôm nay|tối qua|tuần (?:này|trước|sau)|tháng (?:này|trước|sau)|\d+ (?:ngày|tuần|tháng|năm)|hôm kia|sáng nay|bây giờ/iu,
    )?.[0] || "";
  const parts = text.split(/(?<=[.!?])\s*|[,;]\s*|\s+nhưng\s+/iu);
  for (const part of parts) {
    const v = analyze(part),
      x = v.q;
    if (
      !x ||
      /\b(vi du|mong rang|suy doan|hy vong|hinh nhu|co le|chac la|chua ro|nguoi ta noi|la bai noi)\b/.test(
        x,
      ) ||
      /^(neu|gia su|uoc gi|lieu|hinh nhu|co le|nghe noi|co phai|gia nhu|toi nghi|minh nghi|vi sao|tai sao|hay la|toi so rang|minh so rang)\b/.test(
        x,
      ) ||
      /\b(se|gia su|co phai|co nen|hay khong|minh doan|toi doan|du doan|tarot|la bai|co the|khong biet)\b/.test(
        x,
      ) ||
      part.trim().endsWith("?") ||
      /\bkhong$/.test(x)
    )
      continue;
    const speculative =
      /\b(neu|gia nhu|lo rang|so rang|mong|uoc|hinh nhu|nghi la|nghe bao|nghe noi|toi so|em so|minh so|toi lo|em lo|minh lo)\b/.test(
        x,
      );
    const self =
      /^(?:(?:hom qua|hom nay|tuan truoc|thang truoc|gio|bay gio|thuc ra|that ra|dinh chinh) )?(toi|minh|em|tui|to|t) /.test(
        x,
      );
    if (
      !speculative &&
      !/\b(khong phai|chua chac|chua tung|nham la|khong dung la|chua biet|tiec la|chua he|dau co|du dinh|du kien|gia dinh toi da chia tay)\b/.test(
        x,
      )
    ) {
      if (
        v.waiting &&
        /^(?:(?:bay gio|gio|nhung|hom nay|truoc day) )?(?:toi|minh|em|tui|to|t|da quyet|quyet dinh)\b/.test(
          x,
        ) &&
        !/^(ho|anh ay|co ay|nguoi ay) /.test(x)
      )
        add(
          "wait",
          v.waiting < 0 ? "stopWaiting" : "waiting",
          v.waiting < 0 ? "bạn không muốn chờ nữa" : "bạn vẫn muốn chờ",
        );
      if (
        /(?:toi|minh|em|tui) (?:da |vua |lai |moi )?(?:chu dong )?(?:ru|moi) (ho|ban ay|nguoi ay|anh ay|co ay)|nguoi ru la (toi|minh|em|tui)/.test(
          x,
        )
      )
        add("invitation", "selfInvited", "chính bạn là người mở lời hẹn");
      else if (
        /(?:khong|chua|chang) (?:he |con )?(?:ru|moi) (?:toi|minh|em|tui|di)/.test(
          x,
        )
      )
        add("invitation", "noInvitation", "chưa có lời mời từ người ấy");
      else if (
        /\b(ru|moi) (?:(?:toi|minh|em|tui) )?di (choi|an|ca phe|xem phim)\b/.test(
          x,
        ) &&
        !/\b(muon|dinh|mong|toi ru|minh ru|em ru|tui ru|nhom)\b/.test(x)
      )
        add("invitation", "invited", "người ấy đã rủ bạn gặp mặt");
      if (
        !/^(toi|minh|tui|em|to) /.test(x) &&
        /\b(it khi|hiem khi|khong|chua bao gio|chang|khong con) (?:tu |chu dong )?(?:nhan|goi|lien lac|chu dong)|it chu dong|luon la (toi|minh) nhan/.test(
          x,
        )
      )
        add("contact", "lowInitiative", "người ấy ít chủ động liên lạc");
      else if (
        !/^(toi|minh|tui|em|to) /.test(x) &&
        /\b(chu dong|tu) (?:nhan|goi|tim den|lien lac)/.test(x) &&
        !/\b(toi|minh|em|tui) (?:da |vua |phai )?chu dong/.test(x)
      )
        add("contact", "initiative", "người ấy đã chủ động liên lạc");
      if (v.cold && !/^(toi|minh|tui|em) /.test(x))
        add(
          "warmth",
          v.cold < 0 ? "lessCold" : "mixedSignals",
          v.cold < 0 ? "người ấy đã bớt lạnh nhạt" : "người ấy tỏ ra lạnh nhạt",
        );
      if (family.test(x) || /^(me|bo|ba) /.test(x)) {
        if (/\b(khong|chua) (?:he |con )?(?:dong y|ung ho|cho phep)\b/.test(x))
          add("family", "opposition", "gia đình chưa đồng ý");
        else if (
          v.opposed < 0 ||
          (/\b(da dong y|ung ho|dong y cho)\b/.test(x) &&
            !x.includes("khong ung ho"))
        )
          add("family", "oppositionEnded", "người nhà đã bớt phản đối");
        else if (v.opposed > 0 || /khong (?:cho|dong y)/.test(x))
          add("family", "opposition", "gia đình chưa đồng ý");
        if (
          /\b(lo|so|ngai|ban khoan|e ngai)\b/.test(x) &&
          !/\b(khong|het|chang) (con )?(lo|so|ngai)\b/.test(x)
        ) {
          if (/kho xin viec|thu nhap|dau ra/.test(x))
            add("concern", "familyCareer", "gia đình lo về đầu ra nghề nghiệp");
          else if (/hoc phi|chi phi/.test(x))
            add("concern", "studyCosts", "gia đình lo về chi phí học");
        }
      }
      if (
        /^(?:(?:hom qua|hom nay|tuan truoc|thang truoc) )?(?:toi|minh|em|tui|chung toi|chung minh|bon minh|tui minh|hai dua|hai chung toi|hai bon minh) /.test(
          x,
        ) &&
        /\b(da chia tay|chia tay roi|vua chia tay)\b/.test(x)
      )
        add("relationship", "separated", "hai người đã chia tay");
      if (
        /^(?:(?:hom qua|hom nay|tuan truoc|thang truoc) )?(?:toi|minh|em|tui|chung toi|chung minh|bon minh|tui minh|hai dua|hai chung toi|hai bon minh) /.test(
          x,
        ) &&
        /\b(da quay lai|da tai hop|quay lai roi)\b/.test(x)
      )
        add("relationship", "reunited", "hai người đã quay lại");
      if (
        self &&
        /\b(toi|minh|em|tui|to|t) (da|vua) (?:xin |nop don )?nghi viec\b/.test(
          x,
        ) &&
        !x.includes("chua")
      )
        add("job", "resigned", "bạn đã nghỉ việc hoặc nộp đơn nghỉ");
      if (
        self &&
        /\b(toi|minh|em|tui|to|t) (da|vua) (?:nhan viec|di lam|bat dau cong viec)/.test(
          x,
        )
      )
        add("job", "startedJob", "bạn đã nhận việc");
      if (
        /(?:toi|minh|em|tui) (?:da |vua )?(?:quyet dinh |quyet |muon )?(?:o lai cong ty|tiep tuc lam viec)/.test(
          x,
        )
      )
        add("jobPlan", "stayJob", "bạn muốn ở lại công ty");
      if (
        /(?:toi|minh|em|tui) (?:da |vua )?(?:quyet dinh |quyet |muon )(?:nghi viec|doi viec)/.test(
          x,
        )
      )
        add("jobPlan", "leaveJob", "bạn muốn rời công việc hiện tại");
      if (
        /(?:toi|minh|em|tui) (?:da |vua )?(?:quyet dinh |quyet |muon )?(?:chuyen nganh|doi nganh)/.test(
          x,
        )
      )
        add("studyPlan", "switchStudy", "bạn muốn chuyển ngành");
      if (
        /(?:toi|minh|em|tui) (?:da |vua )?(?:quyet dinh |quyet |muon )?(?:hoc tiep|tiep tuc hoc)/.test(
          x,
        )
      )
        add("studyPlan", "keepStudy", "bạn muốn học tiếp");
    }
    const mood = part.match(
      /(?:^|\s)(?:mình|tôi|em|tui|tớ|mik|mk|toi|minh) (?:(?:vẫn|đã|đang|cảm thấy|thấy|rất|khá|hơi|thật sự|cũng|thay|cam thay|rat) )*(không còn |không |hết |ko |khong con )?(buồn|vui|nhẹ nhõm|bất an|lo lắng|tủi thân|ghen|sợ|áp lực|thất vọng|mệt mỏi|buon|lo lang|nhe nhom|met moi)(?=\s|[.!?,]|$)/iu,
    );
    if (
      mood &&
      !/\b(noi|ke|bao|doan|nghi|neu)\b/.test(x) &&
      !/^(ho|anh ay|co ay|nguoi ay) /.test(x)
    ) {
      const emotion =
        (
          {
            buon: "buồn",
            lo_lang: "lo lắng",
            nhe_nhom: "nhẹ nhõm",
            met_moi: "mệt mỏi",
          } as Record<string, string>
        )[fold(mood[2]).replaceAll(" ", "_")] || mood[2].toLowerCase();
      const state = (mood[1] ? "không còn " : "") + emotion;
      add("emotion", state, "bạn thấy " + state);
    }
  }
  return { facts, corrected, time, question, intent: a.intent };
}
export function ledger(rows: History) {
  const people = new Map<
    string,
    {
      person: string;
      names: Set<string>;
      aliases: Set<string>;
      sessions: Set<string>;
    }
  >();
  for (const e of rows) {
    if (e.link === "self" || e.pending) continue;
    const n = people.get(e.person) ?? {
      person: e.person,
      names: new Set<string>(),
      aliases: new Set<string>(),
      sessions: new Set<string>(),
    };
    if (e.name) n.names.add(e.name);
    if (e.relation) n.aliases.add(e.relation);
    n.sessions.add(e.session);
    people.set(e.person, n);
  }
  const graph = [...people.values()].map((n) => ({
    from: "me",
    to: n.person,
    names: [...n.names],
    relations: [...n.aliases],
    sessions: [...n.sessions],
  }));
  const timeline = rows
    .filter((r) => !r.pending)
    .flatMap((r) =>
      r.facts.map((f) => ({ ...f, source: r.id, at: r.at, person: r.person })),
    );
  return {
    graph,
    emotions: timeline.filter((x) => x.slot === "emotion"),
    decisions: timeline.filter((x) =>
      ["wait", "jobPlan", "studyPlan"].includes(x.slot),
    ),
    semantic: timeline.filter((x) => x.state === "active"),
    questions: rows
      .filter((r) => r.question)
      .map((r) => ({ id: r.id, text: r.text, at: r.at, person: r.person })),
    readings: [
      ...new Map(
        [...rows]
          .sort((a, b) => b.turn - a.turn)
          .map((r) => [r.session, { id: r.session, at: r.at, ...r.reading }]),
      ).values(),
    ],
  };
}
