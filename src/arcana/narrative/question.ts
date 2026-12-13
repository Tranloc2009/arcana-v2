import type { Plan } from "../reasoning";
import { lenses, type Lens } from "../situations";
import { analyze, topicNames } from "../engine";
import { fold } from "../context";

// Each distinction is reusable across questions, decks and speaker styles.
// The two clauses describe competing explanations, not facts about a person.
type Axis = [string, string, string];
const axes: Record<Lens, Axis> = {
  mixed: [
    "những lúc gần rồi lại xa",
    "họ chủ động tìm bạn",
    "họ chỉ đáp lại khi bạn mở lời",
  ],
  unrequited: [
    "tình cảm đơn phương",
    "họ muốn gặp riêng bạn",
    "họ cũng quan tâm tới bạn bè theo cách ấy",
  ],
  undefinedLove: [
    "mối quan hệ này",
    "cả hai muốn cùng đi xa hơn",
    "sự gần gũi hiện giờ đã đủ với một người",
  ],
  replaced: [
    "vị trí của bạn trong mối quan hệ",
    "một thói quen chung đã thay đổi",
    "hai bên chưa thống nhất mình cần gì",
  ],
  jealous: [
    "ranh giới giữa hai người",
    "một lời hứa đã bị phá vỡ",
    "hai người vẫn hiểu khác nhau về điều được phép",
  ],
  hope: [
    "sự quan tâm của người ấy",
    "họ tự tìm dịp gần bạn",
    "họ vui khi có người quan tâm",
  ],
  breakup: [
    "khả năng nối lại",
    "nguyên nhân chia tay đã thay đổi",
    "cảm giác quen thuộc đang trở lại",
  ],
  lettingGo: [
    "những điều còn lưu luyến",
    "bạn muốn gặp lại con người hiện tại của họ",
    "bạn nhớ một quãng đời đã qua",
  ],
  rejection: [
    "việc bày tỏ tình cảm",
    "họ từng nói rõ giới hạn",
    "bạn chưa biết câu trả lời",
  ],
  unseen: [
    "công sức bạn đã bỏ ra",
    "bạn cần được ghi nhận",
    "bạn cần có người chia bớt phần việc",
  ],
  pressure: [
    "áp lực học tập",
    "nhịp học đang quá sức",
    "cách ôn chưa hợp với dạng bài",
  ],
  failure: [
    "lần chưa đạt mục tiêu",
    "bạn còn thiếu một kỹ năng",
    "điều kiện lần này khiến bạn khó thể hiện đúng khả năng",
  ],
  lost: [
    "hướng đi sắp tới",
    "bạn cần thử một việc mới",
    "bạn đã có hướng nhưng chưa biết bắt đầu ở đâu",
  ],
  future: [
    "lựa chọn trước mắt",
    "bạn thiếu thông tin để quyết định",
    "bạn mong có một bảo đảm mà chưa ai có thể đưa ra",
  ],
  partner: [
    "người bạn muốn đồng hành",
    "hai người dễ rung động khi mới gặp",
    "cả hai có thể sống cùng nhịp khi bận rộn",
  ],
  studyFamily: [
    "chuyện chọn ngành trong gia đình",
    "bạn không muốn học ngành ấy",
    "bạn ngại làm người nhà thất vọng",
  ],
  study: [
    "lựa chọn học tập",
    "bạn thích nội dung môn học",
    "bạn thích hình dung về nghề sau này",
  ],
  career: [
    "hướng đi trong công việc",
    "bạn muốn đổi loại công việc",
    "bạn cần những điều kiện làm việc khác",
  ],
  family: [
    "chuyện trong nhà",
    "người nhà có một nỗi lo cụ thể",
    "mọi người đang làm theo một lệ cũ",
  ],
  money: [
    "kế hoạch chi tiêu",
    "một khoản đột xuất làm lệch kế hoạch",
    "mức chi thường xuyên đã vượt dự tính",
  ],
  friend: [
    "tình bạn này",
    "hai bên khó sắp xếp thời gian",
    "có một chuyện chưa được nói ra",
  ],
  daily: [
    "ngày hôm nay",
    "việc ấy thật sự cần làm ngay",
    "có người đang mong bạn trả lời sớm",
  ],
  wait: [
    "việc tiếp tục chờ",
    "hai bên đã hẹn với nhau",
    "bạn đang tự để dành thời gian cho một khả năng",
  ],
  stop: [
    "quyết định dừng chờ",
    "bạn muốn khép lại hẳn",
    "bạn chỉ muốn lấy lại quyền sắp xếp thời gian",
  ],
  changed: [
    "sự thay đổi gần đây",
    "họ đã thay đổi cách giữ liên lạc",
    "lần này hoàn cảnh thuận lợi hơn",
  ],
};
type Detail = [
  number[],
  RegExp,
  Axis,
  string,
  string,
  ("contact" | "reconcile")?,
];
const details: Detail[] = [
  [
    [0, 2],
    /da doc|khong tra loi|im lang|mat lien lac|ghost|bien mat/,
    [
      "khoảng im lặng",
      "họ chưa sẵn sàng trả lời",
      "hai bạn mong đợi những nhịp liên lạc khác nhau",
    ],
    "Việc chưa nhận được hồi âm cho bạn biết cuộc trò chuyện đang dừng ở đâu. Nó chưa nói được vì sao người kia dừng lại.",
    "Nếu có hồi âm, bạn cần một lời giải thích hay cần thay đổi cách hai người giữ liên lạc?",
  ],
  [
    [3],
    /chuyen truong|chuyen lop|bao luu|nghi hoc/,
    [
      "việc thay đổi môi trường học",
      "nơi học hiện tại có điều chưa hợp",
      "bạn cần một khoảng để theo kịp chương trình",
    ],
    "Nếu đổi chỗ học mà vẫn giữ nguyên chương trình, khó khăn nào sẽ đi theo bạn?",
    "Bạn có thể thử thay đổi một điều ở nơi đang học trước khi quyết định chuyển hẳn không?",
  ],

  [
    [0, 2],
    /nguoi yeu cu|nguoi cu|tinh cu|chia tay|quay lai/,
    [
      "việc liên lạc sau chia tay",
      "bạn muốn nói điều còn bỏ dở",
      "bạn muốn khôi phục một thói quen cũ",
    ],
    "Một cuộc trò chuyện có thể giúp nói hết một điều mà vẫn không thay đổi lý do hai người đã dừng.",
    "Nếu biết cuộc nói chuyện sẽ không dẫn đến quay lại, bạn còn muốn nói điều gì?",
    "contact",
  ],
  [
    [0, 2],
    /mat khau|pass|rieng tu|kiem soat|cong khai|bi mat/,
    [
      "quyền riêng tư",
      "hai người cần cảm giác an tâm",
      "một yêu cầu đang vượt quá giới hạn của bạn",
    ],
    "Tin nhau có thể bắt đầu từ cách hai người đón nhận một giới hạn, kể cả khi người kia chưa hiểu hết lý do.",
    "Bạn sẵn lòng chia sẻ điều gì và muốn giữ riêng điều gì?",
  ],
  [
    [0, 2],
    /xin loi|tha thu|noi doi|cai nhau|that hua|that vong|lan thu/,
    [
      "việc hàn gắn",
      "hai người muốn chấm dứt tranh cãi",
      "điều gây tổn thương đã được nhìn nhận",
    ],
    "Kết thúc một cuộc cãi vã có thể đem lại nhẹ nhõm ngay. Lòng tin lại tùy vào chuyện gì xảy ra khi tình huống ấy lặp lại.",
    "Lần tới, hành động nào sẽ cho thấy lời xin lỗi đã được hiểu đúng?",
  ],
  [
    [0, 2],
    /toi ngay|quen hen|huy|doi lich|buoi gap|doi gio|de xuat lich|ban ron/,
    [
      "những cuộc hẹn",
      "lịch trình đang vướng",
      "việc thu xếp đang nghiêng về một phía",
    ],
    "Một lần lỡ hẹn có nhiều lý do. Cách một người thu xếp lại sau đó cho biết họ sẵn lòng dành chỗ cho cuộc gặp đến mức nào.",
    "Ai là người đề xuất thời gian gặp thay thế?",
  ],
  [
    [0, 2],
    /ca nhom|ban be|chi la ban|gioi thieu|lich su|chi xem|thich that|than thiet/,
    [
      "ranh giới giữa thân thiện và hẹn hò",
      "họ thích ở gần bạn như một người bạn",
      "họ muốn tìm thêm cơ hội gặp riêng",
    ],
    "Thân thiết cho biết hai người thoải mái với nhau đến đâu. Muốn hiểu hướng đi của mối quan hệ cần thêm dấu hiệu về điều cả hai muốn.",
    "Hai người từng nói về ý nghĩa của những lần gặp riêng chưa?",
  ],
  [
    [6],
    /nhat ky|rieng|mat khau|doc trom|kiem tra dien thoai/,
    [
      "khoảng riêng trong gia đình",
      "người nhà muốn được yên tâm",
      "cách họ tìm hiểu vượt khỏi điều bạn đồng ý",
    ],
    "Bạn có thể sẵn sàng kể một chuyện và vẫn muốn được tự chọn lúc kể. Hai mong muốn ấy hoàn toàn có thể đi cùng nhau.",
    "Có điều gì bạn sẽ chủ động chia sẻ nếu biết phần còn lại được tôn trọng?",
  ],
  [
    [0, 2],
    /yeu xa|cach xa|xa nhau|khac tinh|khac nuoc/,
    [
      "khoảng cách địa lý",
      "hai bạn thiếu thời gian gặp nhau",
      "chưa ai biết lần gặp tới sẽ do ai thu xếp",
    ],
    "Có lịch gặp chưa chắc làm người ta bớt cô đơn. Cách hai người cùng sửa kế hoạch khi lỡ hẹn thường nói được nhiều hơn.",
    "Nếu một cuộc hẹn phải dời, ai sẽ chủ động tìm ngày khác?",
  ],
  [
    [0, 2],
    /\b(da doc|im lang|tra loi|ghost|bien mat|nhan tin|chu dong)\b/,
    [
      "nhịp liên lạc",
      "họ ít dùng tin nhắn",
      "việc duy trì liên lạc đang dồn về một phía",
    ],
    "Trả lời nhanh cho biết họ có mặt khi bạn tìm đến. Tự bắt chuyện lại cho biết họ có muốn duy trì liên lạc khi bạn không mở lời.",
    "Ngoài tin nhắn, họ có tự tìm dịp gặp bạn không?",
  ],
  [
    [0, 2],
    /cuoi|ket hon|song chung/,
    [
      "chuyện sống cùng nhau",
      "hai bạn muốn cùng một điều nhưng khác thời điểm",
      "hai bạn hình dung khác nhau về cuộc sống chung",
    ],
    "Đồng ý về một tương lai chung thường dễ hơn đồng ý về một ngày bình thường trong tương lai ấy.",
    "Nếu một người phải làm muộn cả tuần, phần việc ở nhà sẽ được chia thế nào?",
  ],
  [
    [0, 2],
    /nguoi cu|nguoi yeu cu|tinh cu|chia tay|quay lai/,
    [
      "chuyện cũ",
      "cách hai người giải quyết bất đồng đã đổi",
      "hai người thấy dễ chịu khi nhớ lại những lúc vui",
    ],
    "Nếu quay lại mà mọi bất đồng vẫn được giải quyết như lần cuối, phần nào của mối quan hệ sẽ thật sự khác?",
    "Có thay đổi nào bạn đã nhìn thấy ngoài những lời nhắc về kỷ niệm?",
    "reconcile",
  ],
  [
    [1],
    /lich|ban ron|cong tac|thoi gian/,
    [
      "nhịp sống chung",
      "người ấy có nhiều thời gian rảnh",
      "người ấy biết tôn trọng lịch riêng của bạn",
    ],
    "Hợp nhau về thời gian còn nằm ở cách đón nhận câu “hôm nay mình bận”.",
    "Bạn muốn hai người xử lý thế nào khi lịch làm việc thay đổi sát giờ?",
  ],
  [
    [3],
    /hoc phi|hoc bong|chi phi|tien hoc/,
    [
      "chi phí học",
      "ngành học không phù hợp",
      "cách chi trả hiện tại chưa khả thi",
    ],
    "Đừng để một con số học phí trả lời thay câu hỏi mình có muốn theo nghề này hay không.",
    "Nếu học phí được chia nhỏ, điều gì vẫn khiến bạn ngần ngại?",
  ],
  [
    [3],
    /diem|thi\b|de thi|kiem tra|truot|qua mon|on bai|hoc kem/,
    [
      "kết quả học tập",
      "bạn cần học lại một phần kiến thức",
      "bạn hiểu bài nhưng chưa làm kịp trong giờ thi",
    ],
    "Hai bài cùng điểm thấp có thể cần hai cách ôn trái ngược. Hãy xem bạn có làm được câu sai khi bỏ giới hạn thời gian không.",
    "Ở lần làm lại không bấm giờ, lỗi nào vẫn còn nguyên?",
  ],
  [
    [3],
    /ket hop|song song|hai nganh|vua .* vua|cung luc|nhung .*thich/,
    [
      "hai hướng học",
      "hai hướng đòi hỏi lịch học xung đột",
      "chúng có một phần việc chung",
    ],
    "Trước khi bỏ một hướng, thử tìm một sản phẩm nhỏ cần kỹ năng của cả hai. Quá trình làm sẽ cho bạn biết phần giao nhau có đủ thú vị để theo lâu dài không.",
    "Bạn có thể thử việc gì dùng được cả hai kỹ năng trong một buổi?",
  ],
  [
    [3],
    /hoc them|cach hoc|tap trung|tri hoan|mat goc|bai tap|tu hoc/,
    [
      "cách học",
      "bạn chưa hiểu cách làm",
      "bạn hiểu lúc xem lời giải nhưng chưa tự làm được",
    ],
    "Đọc lại thấy quen và tự làm được khi đóng sách là hai mức hiểu khác nhau.",
    "Bạn bắt đầu vướng ở bước nào khi tự làm lại một bài?",
  ],
  [
    [4],
    /luong|thu nhap|offer|loi moi|nhan viec/,
    [
      "đề nghị công việc",
      "mức lương có sức hút",
      "bản thân phần việc cũng đáng để theo đuổi",
    ],
    "Giả sử hai nơi trả ngang nhau. Lúc ấy lý do bạn chọn một nơi sẽ chỉ ra điều đáng thương lượng ngoài tiền lương.",
    "Điều kiện nào nếu không có trong thỏa thuận sẽ khiến bạn đổi ý?",
  ],
  [
    [4],
    /sep|dong nghiep|quan ly|doi nhom/,
    [
      "môi trường làm việc",
      "cách phân việc khiến bạn vướng",
      "bản thân nhiệm vụ không còn phù hợp",
    ],
    "Nếu giữ nguyên đầu việc và đổi người giao việc, phần khó chịu nào vẫn còn?",
    "Bạn muốn thay đổi điều gì trong lần giao việc tiếp theo?",
  ],
  [
    [4],
    /thu viec|phong van|tim viec|ung tuyen|thang chuc|de bat|du an/,
    [
      "cơ hội nghề nghiệp",
      "bạn thiếu kinh nghiệm cần thiết",
      "người đánh giá chưa nhìn thấy đầy đủ việc bạn làm được",
    ],
    "Có một khoảng cách giữa làm được việc và chứng minh được mình đã làm gì. Một ví dụ có kết quả cụ thể giúp kiểm tra khoảng cách đó.",
    "Bạn có thể xin phản hồi về tiêu chí nào đang quyết định kết quả?",
  ],
  [
    [4],
    /qua tai|tang ca|met|kiet suc|nghi bu/,
    [
      "khối lượng công việc",
      "đây là đợt cao điểm có ngày kết thúc",
      "lịch làm quá sức đã thành thông lệ",
    ],
    "Một ngày nghỉ có thể giúp hồi sức. Khi trở lại, số việc phát sinh mới cho thấy lịch đó có bền không.",
    "Nếu tuần sau vẫn có thêm việc, nhiệm vụ nào được phép lùi lại?",
  ],
  [
    [6],
    /so sanh|thua kem|bang con|anh trai|chi gai/,
    [
      "cách người nhà nhìn nhận bạn",
      "họ muốn nhắc đến một việc cụ thể",
      "cách họ nói khiến bạn phải so mình với người khác",
    ],
    "Một lời nhận xét có thể giúp bạn sửa việc cụ thể. Bị đặt cạnh một người khác lại khiến bạn phải bảo vệ cả con người mình.",
    "Nếu bỏ tên người kia ra khỏi câu chuyện, gia đình muốn bạn thay đổi việc gì?",
  ],
  [
    [6],
    /viec nha|cham soc|cham me|phu giup|ganh|trach nhiem/,
    [
      "phần việc trong nhà",
      "bạn có thời gian giúp lần này",
      "mọi người mặc định lần nào bạn cũng có thể nhận việc",
    ],
    "Khi một người phải nhớ hết lịch rồi nhờ từng người làm, phần lo liệu vẫn chưa thật sự được chia.",
    "Ai có thể nhận trọn một việc, từ nhớ lịch đến làm xong?",
  ],
  [
    [6],
    /cam|kiem soat|tu do|ra rieng|quyen|tu quyet|khong cho/,
    [
      "quyền tự quyết trong nhà",
      "người nhà cần biết kế hoạch của bạn",
      "họ muốn quyết định thay bạn",
    ],
    "Có những việc bạn sẵn lòng báo trước nhưng vẫn muốn tự quyết. Xác định ranh giới đó trước sẽ giúp cuộc nói chuyện đỡ vòng vo.",
    "Việc gì bạn có thể thỏa thuận, và việc gì cần do bạn chọn?",
  ],
];
export function extractCoreQuestion(p: Plan) {
  const active = p.active;
  const all = active.map((t) => analyze(t.raw));
  const last = all.at(-1)!;
  const opening = all[0];
  const explicit = all.filter((a) => a.ranks[0].score > 0 && a.i !== 9);
  const anchor = explicit.at(-1) ?? opening;
  const shift = active
    .map((t) =>
      /doi chu de|chuyen sang|bay gio .*hoi ve|khong hoi .* nua/.test(
        fold(t.raw),
      ),
    )
    .lastIndexOf(true);
  const q = all
    .slice(Math.max(0, shift))
    .map((a) => a.q)
    .join(" ");
  let topic = opening.i >= 0 ? opening.i : p.a.i >= 0 ? p.a.i : 8;
  if (shift >= 0 && anchor.i >= 0) topic = anchor.i;
  const study = /\b(hoc|nganh|truong|thi cu|diem thi)\b/.test(q);
  const family =
    /\b(bo me|ba me|gia dinh|nha em|phu huynh|cha me)\b/.test(q) ||
    /^(me|bo|ba) /.test(q);
  if (study && family) topic = 3;
  else if (study && topic === 8) topic = 3;
  let lens: Lens = p.lens;
  if (
    shift >= 0 ||
    (topic >= 3 &&
      [
        "hope",
        "rejection",
        "unrequited",
        "mixed",
        "breakup",
        "wait",
        "stop",
        "changed",
        "undefinedLove",
      ].includes(lens))
  )
    lens = (
      [
        "undefinedLove",
        "partner",
        "undefinedLove",
        "study",
        "career",
        "money",
        "family",
        "friend",
        "lost",
        "daily",
      ] as Lens[]
    )[topic];
  if (topic === 3 && family && study) lens = "studyFamily";
  if (
    topic < 3 &&
    /nguoi yeu cu|nguoi cu|chia tay|quay lai/.test(q) &&
    !["lettingGo", "stop", "wait", "jealous"].includes(lens)
  )
    lens = "breakup";
  if (topic === 1) lens = "partner";
  if (topic < 3 && /luc nong luc lanh|khi gan khi xa|luc gan luc xa/.test(q))
    lens = "mixed";
  if (topic === 6 && ["replaced", "jealous", "lost"].includes(lens))
    lens = "family";
  if (topic === 4 && /offer|cong viec|ung tuyen/.test(q)) lens = "career";
  if (topic < 3 && p.events.includes("stopWaiting")) lens = "stop";
  const contact =
    /nhan|lien lac|tin nhan|goi|giao tiep|gap|ib|noi chuyen|chan|theo doi|ket ban|lam ban/.test(
      q,
    );
  if (
    lens === "breakup" &&
    /kho buong|khong muon (quay lai|noi lai)|giu lai|nho |bo theo doi|sau chia tay/.test(
      q,
    ) &&
    !contact
  )
    lens = "lettingGo";
  if (topic === 0 && /khong muon chia tay|khong dinh chia tay/.test(q))
    lens = "undefinedLove";

  const detail = [
    "stop",
    "wait",
    "changed",
    "mixed",
    "studyFamily",
    "lettingGo",
    "rejection",
    "jealous",
    "unseen",
    "replaced",
  ].includes(lens)
    ? undefined
    : details.find(
        ([topics, r, , , , scope]) =>
          topics.includes(topic) &&
          r.test(q) &&
          (lens === "breakup"
            ? scope === (contact ? "contact" : "reconcile")
            : !scope),
      );
  const [subject, left, right] = detail?.[2] ?? axes[lens];
  const [intro, other, ask, action] = lenses[lens];
  return {
    topic,
    lens,
    subject,
    left,
    right,
    thesis: detail?.[3] ?? intro,
    alternative: detail
      ? "Có thể " + left + ", cũng có thể " + right + "."
      : other,
    ask: detail?.[4] ?? ask,
    action: detail ? detail[4] : action,
    goal: last.intent,
    detail: !!detail,
    topicName: topicNames[topic],
    turns: active.slice(Math.max(0, shift)).map((t) => t.index),
  };
}
export type Core = ReturnType<typeof extractCoreQuestion>;
