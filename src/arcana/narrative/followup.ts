import { analyze, combine, type Session } from "../engine";
import { signalFor } from "../events";
import { lenses } from "../situations";
import type { Plan, Reading } from "../reasoning";
import type { Argument } from "./argument";
import { segment } from "./planner";
import { repeated } from "./repetition";

export function resolveFocus(p: Plan) {
  const { q, ref } = p.a;
  if (ref) return p.drawn.find((c) => c.id === ref.id);
  const ord = q.match(
    /la (?:thu )?(dau|mot|hai|ba|bon|nam|sau|bay|tam|chin|muoi|\d+)/,
  )?.[1];
  if (ord)
    return p.drawn[
      ord === "dau"
        ? 0
        : (+ord ||
            "x mot hai ba bon nam sau bay tam chin muoi"
              .split(" ")
              .indexOf(ord)) - 1
    ];
  if (/la cuoi/.test(q)) return p.drawn.at(-1);
  if (/la do|la vua|la nay/.test(q)) {
    const previous = p.active
      .slice(0, -1)
      .reverse()
      .map((t) => analyze(t.raw).ref)
      .find(Boolean);
    if (previous) return p.drawn.find((c) => c.id === previous.id);
  }
  return p.central;
}

function eventReply(p: Plan) {
  const { current, events, a } = p,
    q = a.q,
    signal = signalFor(current.raw),
    seen = (v: string) => p.explained.some((x) => x.includes(v));
  if (current.events.includes("stopWaiting"))
    return (
      lenses.stop[0] +
      " " +
      (events.includes("invited")
        ? "Một lời rủ đi chơi không buộc bạn phải để ngỏ kế hoạch riêng. "
        : "") +
      lenses.stop[3]
    );
  if (current.events.includes("waiting"))
    return lenses.wait[1] + " " + lenses.wait[3] + " " + lenses.wait[2];
  if (
    !current.hypothetical &&
    current.signal === "group" &&
    signal &&
    !seen(signal.observation)
  )
    return signal.observation + " " + signal.question;
  if (current.hypothetical && /ru .*di (choi|an|ca phe)/.test(q))
    return "Nếu có lời mời, hãy xem họ muốn gặp riêng hay rủ cả nhóm. Bạn có thể nhận lời vì muốn gặp họ mà chưa cần coi đó là một buổi hẹn hò.";
  if (current.events.includes("invited") && events.includes("coordination"))
    return "Lần này họ mở lời trước. Bạn có thể để họ tự chọn thời gian và thu xếp buổi đi chơi, rồi xem gánh nặng chuẩn bị có thật sự được chia bớt không.";
  if (current.events.includes("invited"))
    return (
      (events.includes("lowInitiative")
        ? "Lời rủ đi chơi lần này là một ngoại lệ đáng chú ý so với chuyện họ ít khi chủ động nhắn. "
        : "Lời rủ đi chơi cho thấy họ chủ động ở lần này. ") +
      "Một lời mời vẫn chưa nói rõ họ muốn hẹn hò hay gặp như bạn bè. Họ đã cùng bạn chốt ngày giờ chưa?"
    );
  if (current.events.includes("lowInitiative"))
    return "Bạn vừa bổ sung rằng họ ít chủ động nhắn. Có một khác biệt giữa nhiệt tình trả lời và tự tìm đến bạn. Ngoài tin nhắn, họ có tự rủ bạn gặp mặt không?";
  if (p.lens === "stop" && /lam gi|tiep|cho |doi |hanh dong/.test(q))
    return "Mình giữ quyết định dừng chờ mà bạn đã nói. " + lenses.stop[2];
  if (p.lens === "mixed" && a.mixed)
    return "Chưa thể biết lý do họ thay đổi nhịp liên lạc. Thử phân biệt lúc họ trả lời nhiệt tình với lúc họ tự tìm đến bạn. Bạn thấy sự lạnh nhạt xuất hiện sau sự kiện nào hay vào những ngày họ bận?";
  if (a.cold < 0) return lenses.changed[0] + " " + lenses.changed[2];
  if (
    events.includes("lowInitiative") &&
    events.includes("invited") &&
    /chu dong|tinh cam|thich|tin hieu|co y|vay|nghia/.test(q)
  )
    return "Ít nhắn trước và chủ động rủ đi chơi có thể cùng đúng. Để phân biệt cách họ dùng tin nhắn với mức độ quan tâm, mình sẽ nhìn vào việc họ có thu xếp và giữ cuộc hẹn ấy không.";
  if (
    !(events.includes("familyCareer") && current.signal === "listening") &&
    signal &&
    !current.hypothetical &&
    !seen(signal.observation) &&
    !a.ref &&
    signal.id !== "care"
  )
    return signal.observation + " " + signal.question;
  const details = p.active.slice(0, -1).flatMap((t) => t.events);
  if (details.includes("selfInvited") && /thay doi|dieu do|nghia la/.test(q))
    return "Nếu lời mời xuất phát từ bạn, điều đáng nhìn là phần họ góp vào sau đó. Đồng ý khi được rủ khác với tự đề nghị một ngày khác khi bận. Họ đã làm gì để cuộc gặp có thể diễn ra?";
  if (details.includes("lead") && current.signal === "lead")
    return "Khi đào tạo người mới, bạn có thể quan sát việc nào họ tự làm được sau khi bạn hướng dẫn. Đó cũng là ví dụ cụ thể để trao đổi với sếp về mức độ sẵn sàng nhận thêm trách nhiệm.";
  if (details.includes("testScore") && current.signal === "testScore")
    return "Nếu hai lần thi tương đương, điều đáng xem là phần nào đã tăng điểm và cách ôn nào đi cùng thay đổi ấy. Phần đó có lặp lại được ở một đề khác không?";
  if (details.includes("familyCareer") && current.signal === "listening")
    return "Mẹ đã đồng ý nghe bạn trình bày. Vì điều nhà mình lo là đầu ra, bạn có thể bắt đầu bằng một công việc cụ thể sau khi tốt nghiệp rồi mới nói đến lý do chọn ngành.";

  if (
    details.includes("familyCareer") &&
    /thuyet phuc|noi gi|ngan can|phan doi/.test(q)
  )
    return "Điều gia đình băn khoăn là triển vọng việc làm. Thay vì chỉ nói mình thích ngành đó, bạn có thể đem vài tin tuyển dụng thật đến cuộc trao đổi. Cùng xem yêu cầu đầu vào, việc phải làm và lối đi thứ hai nếu chưa tìm được việc.";
  if (details.includes("definedFriend") && /hoi|moi quan he|noi sao/.test(q))
    return "Bạn có thể hỏi ngay từ cách họ giới thiệu bạn. “Hôm ấy nghe bạn gọi mình là bạn bè, mình muốn hiểu cho đúng. Bạn muốn giữ tình bạn này hay muốn thử hẹn hò?”";
  if (details.includes("coordination") && /chia|dong gop|chu dong/.test(q))
    return "Thử để người ấy chọn hoạt động và chốt thời gian cho lần tới. Cách họ nhận và làm phần việc ấy sẽ nói rõ hơn việc họ vui vẻ tham gia một buổi bạn đã lo hết.";
  if (details.includes("lead") && /phan hoi|hoi sep|danh gia/.test(q))
    return "Bạn có thể hỏi người quản lý hai điều. Lúc nào bạn đã giúp đồng đội tự xử lý được việc, và khi nào bạn vẫn ôm việc thay họ? Đó là hai dấu hiệu cụ thể về cách bạn dẫn dắt.";
  if (details.includes("oldMessages") && /nho|cam giac cu/.test(q))
    return "Thử hình dung người ấy quay lại với đúng cách hai người từng đối xử với nhau, kể cả những lúc khó khăn. Bạn còn muốn ở bên họ hay chỉ muốn có lại những khoảnh khắc được quan tâm?";
  if (events.includes("waiting") && /thoi han|bao lau/.test(q))
    return "Có thể đặt một mốc cho chính mình. Hãy chọn thời điểm bạn cần quyết việc riêng và xác định điều gì cần rõ trước ngày ấy. Nếu vẫn chưa có lời hẹn, bạn sẽ sắp xếp kế hoạch của mình thế nào?";
}

export function respond(p: Plan, arg: Argument, s: Session, focus: Reading) {
  const { current, a, explained } = p,
    { q, intent } = a;
  const { core, cards, network } = arg;
  const choice = cards.find((x) => x.card.id === focus.id)!;
  const reply = (k: string, text: string, used: typeof cards = []) =>
    segment(arg, k, text, used, [
      "follow:" + k,
      ...(k === "event" && current.signal ? ["signal:" + current.signal] : []),
    ]);
  const fresh = (options: string[]) =>
    options.find((v) => !repeated(v, explained)) || "";
  if (current.switchPerson)
    return reply(
      "switch",
      "Mình sẽ tách người này khỏi những gì bạn kể trước đó. " +
        (current.names.length
          ? "Bạn muốn hiểu rõ điều gì về " + current.names.at(-1) + "?"
          : "Giữa hai người đã có chuyện gì khiến bạn muốn hỏi?"),
    );
  if (current.correction && p.events.includes("selfInvited"))
    return reply(
      "correction",
      "Bạn là người đưa ra lời mời. Vậy chưa thể tính lần đó là họ chủ động. Họ có cùng bạn tìm một ngày thuận tiện để gặp không?",
    );
  if (a.negatedDraw)
    return reply("keep", "Mình giữ nguyên các lá đã rút. " + arg.conclusion, [
      network.pivot,
      ...(network.other ? [network.other] : []),
    ]);
  if (intent === "AddClarifierCard")
    return reply(
      "draw",
      s.daily
        ? "Phiên hôm nay chỉ có một lá."
        : "Bạn có thể chọn “Rút thêm” để tự lấy một lá từ phần bài còn lại.",
    );
  if (intent === "ExplainConnection") {
    if (cards.length === 1)
      return reply("single", "Phiên này chỉ có một lá. " + core.alternative);
    const selected = /hai la cuoi/.test(q)
      ? cards.slice(-2)
      : /hai la dau/.test(q)
        ? cards.slice(0, 2)
        : cards.filter((x) => a.refs.some((y) => y.id === x.card.id));
    const items = selected.length >= 2 ? selected : cards;
    return reply(
      "connection",
      combine(
        items.map((c) => c.card),
        items.map((c) => c.card.role),
      ),
      items,
    );
  }
  if (intent === "ExplainCard" || a.ref || /la do|la nay|la vua/.test(q)) {
    if (
      /la do|la vua|la nay/.test(q) &&
      explained.some((t) => t.includes(focus.meaning))
    )
      return reply(
        "example",
        focus.name +
          " cần được đọc cùng " +
          (focus.id === network.pivot.card.id
            ? (network.other?.card.name ?? core.subject)
            : network.pivot.card.name) +
          ". " +
          core.alternative +
          " " +
          core.ask,
        [
          choice,
          ...cards.filter(
            (x) =>
              x !== choice &&
              x === (choice === network.pivot ? network.other : network.pivot),
          ),
        ],
      );
    return reply(
      "focus",
      "Ở vị trí " +
        focus.role.toLowerCase() +
        ", " +
        focus.label +
        " giúp soi lại " +
        core.subject +
        ". " +
        focus.meaning +
        " Bạn có thể " +
        choice.verb +
        ". " +
        core.ask,
      [choice],
    );
  }
  if (intent === "SummarizeReading") {
    const conclusion =
      network.pivot.card.name + " nhắc bạn " + network.pivot.verb + ".";
    return reply(
      "summary",
      fresh([
        conclusion + " " + core.ask,
        core.thesis + " " + conclusion,
        core.alternative + " " + core.action,
      ]) || conclusion,
      [network.pivot],
    );
  }
  if (a.opposed < 0 && core.topic === 3)
    return reply(
      "changedSupport",
      "Việc người nhà không còn phản đối mở ra một khoảng để nói về kế hoạch học. Bạn muốn họ cùng bàn chi phí hay chỉ cần họ tôn trọng lựa chọn của bạn?",
    );
  if (
    p.active.some((t) => analyze(t.raw).opposed < 0) &&
    core.topic === 3 &&
    /lam gi|tiep theo/.test(q)
  )
    return reply(
      "nextStudy",
      "Giờ bạn có thể tập trung vào việc học thử. Hãy chọn một bài nhập môn và tự ghi lại phần nào mình vẫn muốn tìm hiểu dù chưa ai yêu cầu.",
    );
  if (current.correction && !current.events.includes("stopWaiting")) {
    const signal = signalFor(current.raw);
    return reply(
      "correction",
      "Mình bỏ cách hiểu trước. " +
        (signal && !current.hypothetical
          ? signal.observation + " " + signal.question
          : core.alternative + " " + core.ask),
    );
  }
  if (core.topic === 1 && /lich|cong tac|thoi gian/.test(q))
    return reply(
      "compatibility",
      "Một người hợp với lịch làm việc của bạn có thể vẫn rất bận. Điều dễ quan sát là họ có cùng bạn tìm giờ khác khi kế hoạch thay đổi, hay mặc định bạn phải là người thu xếp?",
    );
  if (
    core.topic === 6 &&
    /nen noi|noi .*the nao|noi sao|mo loi|bay to|noi voi/.test(q) &&
    arg.feeling
  )
    return reply(
      "expression",
      "Bạn có thể bắt đầu bằng điều đã nghe và cảm giác của mình. “Lúc nghe câu ấy, con thấy " +
        arg.feeling.name +
        ". Con muốn nói hết điều khiến con thấy như vậy rồi mình cùng bàn cách giải quyết được không?”",
    );
  if (core.topic === 3 && /ket hop|song song|ca hai/.test(q))
    return reply(
      "integrate",
      "Có thể thử giao điểm của hai hướng trước khi chọn một. Hãy lấy một kiến thức ở hướng thứ nhất rồi dùng kỹ năng ở hướng thứ hai để giải thích nó cho người mới. Bạn thấy mình thích phần tìm hiểu hay phần làm ra sản phẩm hơn?",
    );
  if (core.topic >= 3 && current.events.includes("invited"))
    return reply(
      "invite",
      "Lời mời ấy có thay đổi điều bạn muốn về " +
        core.subject +
        " hay chỉ làm bạn cần quyết định sớm hơn?",
    );
  if (
    p.active[0].switchPerson &&
    p.active.length === 2 &&
    !current.events.length &&
    !current.signal &&
    /lam gi|tiep theo/.test(q)
  )
    return reply(
      "new-contact",
      "Với người này, hãy bắt đầu bằng việc xác định bạn muốn biết điều gì sau lần trò chuyện tới. Họ đã nói hoặc làm gì khiến bạn phân vân?",
    );
  if (/doi chu de|chuyen sang|bay gio .*hoi ve/.test(q))
    return reply("switchDomain", core.thesis + " " + core.ask);
  const event = eventReply(p);
  if (event && !explained.includes(event)) return reply("event", event);
  if (arg.feeling?.turn === current.index)
    return reply(
      "feeling",
      "Bạn vừa nói mình " +
        arg.feeling.name +
        ". Khi nghĩ đến " +
        core.subject +
        ", điều làm bạn thấy như vậy là việc vừa xảy ra hay điều bạn sợ sẽ xảy ra tiếp theo?",
    );
  if (core.lens === "stop")
    return reply(
      "decision",
      fresh([
        lenses.stop[2],
        lenses.stop[3],
        "Bạn muốn chủ động dành khoảng thời gian ấy cho việc gì?",
      ]) || "Kế hoạch nào của bạn cần được ưu tiên bây giờ?",
    );
  if (intent === "RequestAlternativeInterpretation")
    return reply("alternative", core.alternative + " " + core.ask);
  const fallback = fresh([
    core.action,
    core.ask,
    core.alternative,
    arg.insight,
  ]);
  if (intent === "RequestPracticalAdvice" && fallback)
    return reply("action", fallback, cards);
  for (const item of [choice, ...cards.filter((x) => x !== choice)]) {
    const lead = item.card.name + " nhắc bạn " + item.verb + ".";
    if (!explained.slice(1).some((t) => t.includes(item.verb)))
      return reply(
        "clarify",
        lead +
          " " +
          (fallback ||
            "Nếu thử làm vậy, phần nào của " + core.subject + " sẽ rõ hơn?"),
        [item],
      );
  }
  return reply(
    "unknown",
    fallback ||
      "Đến đây mình cần thêm một chi tiết về " +
        core.subject +
        ". Chuyện gần nhất diễn ra thế nào?",
  );
}
