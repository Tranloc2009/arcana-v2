import React from 'react';

const STARS = [
  { top: '8%', left: '12%', size: 2, duration: '6.5s', delay: '0s' },
  { top: '14%', left: '78%', size: 2.5, duration: '8.2s', delay: '1.1s' },
  { top: '22%', left: '34%', size: 1.5, duration: '7.4s', delay: '0.4s' },
  { top: '29%', left: '89%', size: 2, duration: '9.1s', delay: '2.2s' },
  { top: '38%', left: '6%', size: 2, duration: '7.8s', delay: '1.6s' },
  { top: '44%', left: '64%', size: 1.5, duration: '6.9s', delay: '0.9s' },
  { top: '56%', left: '18%', size: 2.2, duration: '8.8s', delay: '2.7s' },
  { top: '63%', left: '84%', size: 1.8, duration: '7.1s', delay: '0.2s' },
  { top: '72%', left: '42%', size: 1.5, duration: '9.4s', delay: '1.9s' },
  { top: '79%', left: '9%', size: 2.4, duration: '8.0s', delay: '3.0s' },
  { top: '85%', left: '73%', size: 2, duration: '6.7s', delay: '1.3s' },
  { top: '91%', left: '28%', size: 1.5, duration: '7.6s', delay: '2.5s' },
  { top: '18%', left: '53%', size: 1.5, duration: '8.5s', delay: '0.7s' },
  { top: '49%', left: '93%', size: 2, duration: '7.3s', delay: '1.8s' },
  { top: '68%', left: '58%', size: 1.5, duration: '9.0s', delay: '0.5s' },
];

export function StarfieldBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#0A0712]"
    >
      <img
        src="/src/assets/images/tarot_altar_backdrop_1797083154837.jpg"
        alt=""
        referrerPolicy="no-referrer"
        className="h-full w-full object-cover opacity-45"
        onError={(e) => {
          e.currentTarget.style.display = 'none';
        }}
      />
      {/* Soft mystical violet ambient glow */}
      <div
        className="absolute -top-40 left-1/2 h-[480px] w-[780px] -translate-x-1/2 rounded-full opacity-25 blur-3xl"
        style={{
          background:
            'radial-gradient(circle, rgba(113,69,181,0.42) 0%, rgba(33,19,50,0.18) 52%, rgba(10,7,18,0) 75%)',
        }}
      />
      {/* Gentle drifting stars */}
      {STARS.map((star, idx) => (
        <span
          key={idx}
          className="star-drift absolute rounded-full bg-[#D9BD83]"
          style={
            {
              top: star.top,
              left: star.left,
              width: `${star.size}px`,
              height: `${star.size}px`,
              '--star-duration': star.duration,
              '--star-delay': star.delay,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}
