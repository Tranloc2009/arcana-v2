import React from 'react';
import { Sparkles } from 'lucide-react';
import type { GoldenInsightItem } from '../shared/types';

interface GoldenInsightCardProps {
  insight: GoldenInsightItem;
  index?: number;
}

const INSIGHT_LABEL_MAP: Record<GoldenInsightItem['type'], string> = {
  core_conclusion: 'Kết luận cốt lõi',
  synthesis: 'Đúc kết tổng hợp',
  signature: 'Điểm chạm sâu sắc',
  wow: 'Nhận định đắt giá',
  key_message: 'Thông điệp chính',
};

/**
 * GoldenInsightCard — Luxury Mystical Champagne-Gold Highlight Block.
 * Strictly avoids garish bright yellow, thick left accent bars, or badge clutter.
 */
export function GoldenInsightCard({ insight, index = 0 }: GoldenInsightCardProps) {
  const eyebrow = insight.title?.trim() || INSIGHT_LABEL_MAP[insight.type] || 'Điểm sáng cốt lõi';

  return (
    <div
      role="note"
      aria-label={eyebrow}
      className="arcana-golden-card"
      data-testid="golden-insight-card"
      style={{ animationDelay: `${Math.min(index * 70, 210)}ms` }}
    >
      <div className="arcana-golden-head">
        <Sparkles className="arcana-golden-icon" aria-hidden="true" />
        <span className="arcana-golden-label">{eyebrow}</span>
      </div>
      <p className="arcana-golden-text">{insight.text}</p>
    </div>
  );
}
