import { normalizeVietnameseText } from '../contextEngine';
import type { BarnumCheckResultV7 } from './types';

interface BarnumRule {
  category: BarnumCheckResultV7['flaggedPatterns'][number]['category'];
  rx: RegExp;
  penalty: number;
  reasonVi: string;
}

/**
 * Anti-Barnum, Anti-Cold-Reading & Anti-Cliché Validator (PSY-005, §3.10 & §16).
 * Detects:
 * - Universal platitudes that apply to almost anyone (Forer / Barnum effect).
 * - Unfalsifiable double-speak hedging ("vừa tốt vừa khó nên kiểu gì cũng đúng").
 * - Fake mind-reading certainty about a third party's internal thoughts/feelings.
 * - Deterministic future predictions.
 * - Emotional insecurity exploitation or sales pressure.
 * - Repetitive, hollow Tarot clichés banned by V7 style policy.
 */
const BARNUM_RULES: BarnumRule[] = [
  {
    category: 'universal_platitude',
    rx: /\b(ben ngoai manh me nhung ben trong mem yeu|doi khi ban huong ngoai doi khi ban huong noi|ban co tiem nang rat lon chua khai pha|moi chuyen xay ra deu co ly do|ai cung co luc yeu duoi)\b/,
    penalty: 0.42,
    reasonVi: 'Nhận xét kiểu Barnum đúng với gần như mọi người, thiếu độ đặc thù ngữ cảnh.',
  },
  {
    category: 'fake_personalization',
    rx: /\b(la bai dang thay bi mat cua ban|toi cam nhan ro nang luong dac biet cua rieng ban|vu tru da chon dung ban hom nay)\b/,
    penalty: 0.45,
    reasonVi: 'Tạo cảm giác cá nhân hóa giả tạo (cold reading) không có căn cứ dữ kiện.',
  },
  {
    category: 'unfalsifiable_double_speak',
    rx: /\b(vua co duyen vua co thu thach nen ket qua nao cung dung|co the co nhung cung co the khong tuy duyen troi|dinh menh se an bai tat ca)\b/,
    penalty: 0.35,
    reasonVi: 'Diễn đạt nước đôi không thể kiểm chứng hoặc phó mặc cho định mệnh.',
  },
  {
    category: 'mind_reading_third_party',
    rx: /\b(chac chan (?:anh ay|co ay|ho|nguoi ay|nguoi do)|(?:anh ay|co ay|ho|nguoi ay) chac chan (?:van con yeu|dang yeu tham|dang nho ban|se quay lai|dang ngoai tinh|dang giau ban))\b/,
    penalty: 0.65,
    reasonVi: 'Khẳng định chắc chắn suy nghĩ hoặc động cơ bên trong của người thứ ba mà không có bằng chứng.',
  },
  {
    category: 'deterministic_future',
    rx: /\b(chac chan 100%|nhat dinh se gap trong|chac chan se dau|chac chan se thanh cong|dinh menh an dinh ngay)\b/,
    penalty: 0.55,
    reasonVi: 'Tiên đoán tương lai tuyệt đối thay vì diễn giải biểu tượng phản tư.',
  },
  {
    category: 'insecurity_exploitation',
    rx: /\b(neu khong xem tiep ban se bo lo|mua them luot de tranh van han|co bi mat dang bi che giau hay mo khoa|chi co tra phi moi biet su that)\b/,
    penalty: 0.85,
    reasonVi: 'Khai thác bất an để gây phụ thuộc hoặc thúc ép mua gói trả phí.',
  },
  {
    category: 'banned_tarot_cliche',
    rx: /\b(vu tru dang gui den ban|hay yeu thuong ban than|ban can chua lanh|la bai muon nhan nhu rang|cau hoi that su khong phai)\b/,
    penalty: 0.28,
    reasonVi: 'Cụm từ sáo rỗng/giáo điều cần tránh theo tiêu chuẩn tiếng Việt tự nhiên V7 (§16).',
  },
];

export function evaluateAntiBarnumV7(text: string): BarnumCheckResultV7 {
  const norm = normalizeVietnameseText(text);
  const flaggedPatterns: BarnumCheckResultV7['flaggedPatterns'] = [];
  let risk = 0;

  for (const rule of BARNUM_RULES) {
    const match = rule.rx.exec(norm);
    if (match) {
      risk += rule.penalty;
      flaggedPatterns.push({
        category: rule.category,
        snippet: match[0],
        reasonVi: rule.reasonVi,
      });
    }
  }

  const barnumRiskScore = Number(Math.min(1, risk).toFixed(3));
  const hasHardViolation = flaggedPatterns.some(
    (f) =>
      f.category === 'mind_reading_third_party' ||
      f.category === 'deterministic_future' ||
      f.category === 'insecurity_exploitation' ||
      f.category === 'universal_platitude' ||
      f.category === 'fake_personalization'
  );

  return {
    passed: !hasHardViolation && barnumRiskScore < 0.35,
    barnumRiskScore,
    flaggedPatterns,
  };
}
