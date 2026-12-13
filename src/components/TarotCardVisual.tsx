import React, { useState } from 'react';
import type { CardOrientation, TarotCard, TarotSuit } from '../shared/types';

interface TarotCardVisualProps {
  card: TarotCard;
  orientation: CardOrientation;
  flipped: boolean;
  positionLabel?: string;
  size?: 'sm' | 'md' | 'lg';
  interactive?: boolean;
  onClick?: () => void;
  ariaLabel?: string;
}

function SuitEmblemSvg({ suit, number }: { suit: TarotSuit; number: number }) {
  if (suit === 'major') {
    return (
      <svg viewBox="0 0 120 140" className="h-full w-full" fill="none" aria-hidden="true">
        <circle cx="60" cy="68" r="38" stroke="#D9BD83" strokeWidth="0.9" strokeOpacity="0.6" />
        <circle cx="60" cy="68" r="28" stroke="#D9BD83" strokeWidth="0.6" strokeDasharray="3 3" strokeOpacity="0.55" />
        <path
          d="M60 22 L65 56 L98 68 L65 80 L60 114 L55 80 L22 68 L55 56 Z"
          stroke="#D9BD83"
          strokeWidth="1.2"
          fill="rgba(217, 189, 131, 0.08)"
        />
        <circle cx="60" cy="68" r="9" stroke="#D9BD83" strokeWidth="1.2" fill="#211332" />
        <path
          d="M46 32 C54 38, 66 38, 74 32"
          stroke="#D9BD83"
          strokeWidth="0.9"
          strokeOpacity="0.7"
        />
        <path
          d="M46 104 C54 98, 66 98, 74 104"
          stroke="#D9BD83"
          strokeWidth="0.9"
          strokeOpacity="0.7"
        />
        <circle cx="60" cy="14" r="2" fill="#D9BD83" />
        <circle cx="60" cy="122" r="2" fill="#D9BD83" />
        <path
          d="M60 61 L62 66 L67 68 L62 70 L60 75 L58 70 L53 68 L58 66 Z"
          fill="#D9BD83"
        />
      </svg>
    );
  }

  if (suit === 'cups') {
    return (
      <svg viewBox="0 0 120 140" className="h-full w-full" fill="none" aria-hidden="true">
        <circle cx="60" cy="70" r="38" stroke="#D9BD83" strokeWidth="0.7" strokeOpacity="0.35" />
        <path
          d="M36 42 H84 C84 68, 72 80, 60 82 C48 80, 36 68, 36 42 Z"
          stroke="#D9BD83"
          strokeWidth="1.3"
          fill="rgba(113, 69, 181, 0.16)"
        />
        <path d="M60 82 V104 M44 104 H76 M48 110 H72" stroke="#D9BD83" strokeWidth="1.3" />
        <path
          d="M45 34 Q60 22 75 34"
          stroke="#D9BD83"
          strokeWidth="0.9"
          strokeOpacity="0.75"
        />
        <path
          d="M32 94 Q46 88 60 94 T88 94"
          stroke="#D9BD83"
          strokeWidth="0.8"
          strokeOpacity="0.5"
        />
      </svg>
    );
  }

  if (suit === 'wands') {
    return (
      <svg viewBox="0 0 120 140" className="h-full w-full" fill="none" aria-hidden="true">
        <circle cx="60" cy="70" r="38" stroke="#D9BD83" strokeWidth="0.7" strokeOpacity="0.35" />
        <line x1="60" y1="26" x2="60" y2="116" stroke="#D9BD83" strokeWidth="2.2" />
        <path
          d="M60 22 C67 30, 67 40, 60 46 C53 40, 53 30, 60 22 Z"
          stroke="#D9BD83"
          strokeWidth="1.2"
          fill="rgba(217, 189, 131, 0.2)"
        />
        <path d="M60 56 C72 52, 76 44, 72 40" stroke="#D9BD83" strokeWidth="1.1" />
        <path d="M60 72 C48 68, 44 60, 48 56" stroke="#D9BD83" strokeWidth="1.1" />
        <path d="M60 88 C70 84, 74 78, 70 74" stroke="#D9BD83" strokeWidth="1.1" />
      </svg>
    );
  }

  if (suit === 'swords') {
    return (
      <svg viewBox="0 0 120 140" className="h-full w-full" fill="none" aria-hidden="true">
        <circle cx="60" cy="70" r="38" stroke="#D9BD83" strokeWidth="0.7" strokeOpacity="0.35" />
        <path
          d="M60 20 L65 86 H55 Z"
          stroke="#D9BD83"
          strokeWidth="1.2"
          fill="rgba(244, 239, 230, 0.08)"
        />
        <line x1="60" y1="24" x2="60" y2="86" stroke="#D9BD83" strokeWidth="0.8" />
        <path d="M40 86 Q60 92 80 86" stroke="#D9BD83" strokeWidth="1.6" />
        <line x1="60" y1="88" x2="60" y2="112" stroke="#D9BD83" strokeWidth="2" />
        <circle cx="60" cy="115" r="3.5" stroke="#D9BD83" strokeWidth="1.2" />
        <path d="M44 40 L52 46 L60 36 L68 46 L76 40" stroke="#D9BD83" strokeWidth="1" strokeOpacity="0.75" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 120 140" className="h-full w-full" fill="none" aria-hidden="true">
      <circle cx="60" cy="70" r="36" stroke="#D9BD83" strokeWidth="1.4" fill="rgba(217, 189, 131, 0.08)" />
      <circle cx="60" cy="70" r="30" stroke="#D9BD83" strokeWidth="0.7" strokeOpacity="0.6" />
      <polygon
        points="60,41 67,62 89,62 71,75 78,96 60,83 42,96 49,75 31,62 53,62"
        stroke="#D9BD83"
        strokeWidth="1.2"
        fill="rgba(113, 69, 181, 0.14)"
      />
    </svg>
  );
}

const SIZE_CLASSES = {
  sm: 'w-[128px] h-[204px]',
  md: 'w-[172px] h-[278px] sm:w-[186px] sm:h-[300px]',
  lg: 'w-[220px] h-[356px] sm:w-[244px] sm:h-[392px]',
};

export function TarotCardVisual({
  card,
  orientation,
  flipped,
  positionLabel,
  size = 'md',
  interactive = false,
  onClick,
  ariaLabel,
}: TarotCardVisualProps) {
  const [backImgFailed, setBackImgFailed] = useState(false);

  const innerContent = (
    <div className={`tarot-perspective relative ${SIZE_CLASSES[size]} select-none`}>
      {/* Warm champagne reveal halo burst on flip */}
      {flipped && (
        <div
          aria-hidden="true"
          className="animate-reveal-aura pointer-events-none absolute -inset-3 rounded-2xl"
          style={{
            background:
              'radial-gradient(circle, rgba(217,189,131,0.34) 0%, rgba(113,69,181,0.22) 50%, rgba(10,7,18,0) 75%)',
          }}
        />
      )}

      <div className={`tarot-card-inner ${flipped ? 'is-flipped' : ''}`}>
        {/* CARD BACK */}
        <div className="tarot-card-face overflow-hidden rounded-xl border border-[#D9BD83]/45 bg-[#150D22] shadow-[0_14px_34px_rgba(0,0,0,0.55)]">
          {!backImgFailed ? (
            <img
              src="/src/assets/images/tarot_card_back_1797083152636.jpg"
              alt="Mặt sau lá bài Tarot ARCANA MINI"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
              onError={() => setBackImgFailed(true)}
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center border border-[#D9BD83]/30 bg-gradient-to-b from-[#211332] to-[#0A0712] p-3">
              <div className="h-full w-full rounded-lg border border-[#D9BD83]/40 flex items-center justify-center">
                <span className="font-serif text-lg tracking-widest text-[#D9BD83]">✦</span>
              </div>
            </div>
          )}
          <div className="pointer-events-none absolute inset-0 rounded-xl ring-1 ring-inset ring-[#D9BD83]/25" />
          {positionLabel && !flipped && (
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0A0712]/95 via-[#0A0712]/70 to-transparent px-2.5 pb-2.5 pt-6 text-center">
              <span className="block text-[11px] font-medium tracking-wide text-[#D9BD83]">
                {positionLabel}
              </span>
            </div>
          )}
        </div>

        {/* CARD FRONT */}
        <div className="tarot-card-face tarot-card-front flex flex-col justify-between overflow-hidden rounded-xl border border-[#D9BD83]/60 bg-gradient-to-b from-[#1D112C] via-[#130B1E] to-[#0D0816] p-2.5 shadow-[0_16px_40px_rgba(0,0,0,0.65)]">
          {/* Fine inner hairline frame */}
          <div className="pointer-events-none absolute inset-1.5 rounded-lg border border-[#D9BD83]/25" />

          {/* Header code & orientation */}
          <div className="relative z-10 flex items-center justify-between px-1 pt-0.5 text-[10px] tracking-wider text-[#D9BD83]/85">
            <span className="font-mono">{card.code}</span>
            <span className={orientation === 'reversed' ? 'text-[#E3A982]' : 'text-[#D9BD83]/80'}>
              {orientation === 'reversed' ? 'Ngược' : 'Xuôi'}
            </span>
          </div>

          {/* Center artwork (rotates 180deg cleanly if reversed) */}
          <div
            className={`relative z-10 mx-auto my-1 flex flex-1 items-center justify-center transition-transform duration-500 ${
              orientation === 'reversed' ? 'rotate-180' : ''
            } ${size === 'sm' ? 'w-20' : size === 'lg' ? 'w-36' : 'w-28'}`}
          >
            <SuitEmblemSvg suit={card.suit} number={card.number} />
          </div>

          {/* Footer card titles */}
          <div className="relative z-10 border-t border-[#D9BD83]/20 px-1 pt-1.5 text-center">
            <p
              className={`font-serif font-semibold leading-tight text-[#F4EFE6] ${
                size === 'sm' ? 'text-xs' : size === 'lg' ? 'text-lg' : 'text-sm'
              }`}
            >
              {card.nameVi}
            </p>
            <p className="mt-0.5 truncate text-[10px] tracking-wide text-[#D9BD83]/75">
              {card.nameEn}
            </p>
          </div>
        </div>
      </div>
    </div>
  );

  if (interactive) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-label={ariaLabel ?? `${flipped ? 'Xem' : 'Lật'} lá bài ${positionLabel ?? card.nameVi}`}
        className="group relative inline-flex flex-col items-center rounded-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#D9BD83] transition-transform duration-200 hover:-translate-y-1.5"
      >
        {innerContent}
      </button>
    );
  }

  return <div className="inline-flex flex-col items-center">{innerContent}</div>;
}
