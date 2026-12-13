import type { SpreadConfig, SpreadType } from './types';

export const SPREAD_CONFIGS: Record<SpreadType, SpreadConfig> = {
  one: {
    id: 'one',
    nameVi: 'Một lá',
    subtitleVi: 'Tập trung vào một trục năng lượng cốt lõi ngay lúc này',
    cardCount: 1,
    positions: [
      {
        index: 0,
        key: 'present_message',
        labelVi: 'Thông điệp hiện tại',
        descriptionVi: 'Điều đáng chú ý nhất trong hoàn cảnh hiện tại của bạn.',
      },
    ],
  },
  three: {
    id: 'three',
    nameVi: 'Ba lá',
    subtitleVi: 'Nhìn mạch chuyển động từ nền tảng đến hướng mở tiếp theo',
    cardCount: 3,
    positions: [
      {
        index: 0,
        key: 'past',
        labelVi: 'Quá khứ',
        descriptionVi: 'Bối cảnh hoặc trải nghiệm gần nhất dẫn đến tình huống này.',
      },
      {
        index: 1,
        key: 'present',
        labelVi: 'Hiện tại',
        descriptionVi: 'Trọng tâm cảm xúc, dữ kiện và điểm nút đang diễn ra.',
      },
      {
        index: 2,
        key: 'ahead',
        labelVi: 'Khả năng phía trước',
        descriptionVi: 'Xu hướng có thể mở ra nếu mọi thứ tiếp diễn theo quỹ đạo hiện tại.',
      },
    ],
  },
  four_love: {
    id: 'four_love',
    nameVi: 'Bốn lá tình cảm',
    subtitleVi: 'Bóc tách góc nhìn của bạn, tín hiệu thực tế và chiều sâu kết nối',
    cardCount: 4,
    positions: [
      {
        index: 0,
        key: 'you',
        labelVi: 'Bạn',
        descriptionVi: 'Tâm thế, nhu cầu và cách bạn đang bước vào kết nối này.',
      },
      {
        index: 1,
        key: 'to_observe',
        labelVi: 'Điều cần quan sát',
        descriptionVi: 'Những tín hiệu thực tế, giới hạn hoặc điểm dễ hiểu nhầm cần để ý.',
      },
      {
        index: 2,
        key: 'connection',
        labelVi: 'Kết nối',
        descriptionVi: 'Động lực tương tác và bản chất mối liên kết giữa hai người.',
      },
      {
        index: 3,
        key: 'advice',
        labelVi: 'Lời khuyên',
        descriptionVi: 'Cách ứng xử tỉnh táo và phù hợp với ranh giới của bạn lúc này.',
      },
    ],
  },
  five_deep: {
    id: 'five_deep',
    nameVi: 'Năm lá chuyên sâu',
    subtitleVi: 'Phân tích nhiều lớp cho quyết định quan trọng hoặc nút thắt phức tạp',
    cardCount: 5,
    positions: [
      {
        index: 0,
        key: 'situation',
        labelVi: 'Hoàn cảnh',
        descriptionVi: 'Bức tranh thực tế và các yếu tố chính đang định hình vấn đề.',
      },
      {
        index: 1,
        key: 'obstacle',
        labelVi: 'Trở ngại',
        descriptionVi: 'Điểm nghẽn bên ngoài hoặc mâu thuẫn nội tâm đang kéo chững lại.',
      },
      {
        index: 2,
        key: 'to_understand',
        labelVi: 'Điều cần hiểu',
        descriptionVi: 'Góc nhìn sâu hơn giúp bạn nhìn rõ bản chất thay vì phản ứng vội.',
      },
      {
        index: 3,
        key: 'choice',
        labelVi: 'Lựa chọn',
        descriptionVi: 'Trục cân nhắc thực tế và quyền chủ động bạn đang nắm giữ.',
      },
      {
        index: 4,
        key: 'direction',
        labelVi: 'Hướng phát triển',
        descriptionVi: 'Bước dịch chuyển khả thi và mạch phát triển dài hơi hơn.',
      },
    ],
  },
  custom: {
    id: 'custom',
    nameVi: 'Trải bài THE ARCANA',
    subtitleVi: 'Trải bài linh hoạt theo vị trí từ bàn bài 3D (1–12 lá, bao gồm Celtic Cross & lá làm rõ)',
    cardCount: 1,
    positions: [
      {
        index: 0,
        key: 'focus',
        labelVi: 'Trọng tâm',
        descriptionVi: 'Vị trí linh hoạt theo đúng thiết lập của bàn bài.',
      },
    ],
  },
};

export const SPREAD_LIST: SpreadConfig[] = [
  SPREAD_CONFIGS.one,
  SPREAD_CONFIGS.three,
  SPREAD_CONFIGS.four_love,
  SPREAD_CONFIGS.five_deep,
];

export function getSpreadConfig(spreadType: SpreadType): SpreadConfig {
  return SPREAD_CONFIGS[spreadType];
}
