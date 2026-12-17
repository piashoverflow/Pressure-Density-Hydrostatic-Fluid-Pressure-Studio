import React from 'react';

interface PressureGaugeProps {
  label: string;
  valueText: string;
  unit: string;
  subText?: string;
  normalized: number; // 0 to 1
  accentColor?: string;
}

export const PressureGauge: React.FC<PressureGaugeProps> = ({
  label,
  valueText,
  unit,
  subText,
  normalized,
  accentColor = '#059669',
}) => {
  const clamped = Math.max(0, Math.min(1, normalized));
  const radius = 64;
  const cx = 84;
  const cy = 78;
  const circumference = Math.PI * radius;
  const dashOffset = circumference * (1 - clamped);

  // Needle angle from -180 deg (left) to 0 deg (right)
  const angleRad = Math.PI * (1 - clamped);
  const needleLen = 52;
  const nx = cx + needleLen * Math.cos(angleRad);
  const ny = cy - needleLen * Math.sin(angleRad);

  const ticks = [0, 0.25, 0.5, 0.75, 1];

  return (
    <div className="flex flex-col items-center">
      <div className="text-xs font-semibold text-slate-600 mb-1">{label}</div>
      <div className="relative w-[168px] h-[94px]">
        <svg viewBox="0 0 168 94" className="w-full h-full overflow-visible" aria-hidden="true">
          {/* Background Arc */}
          <path
            d={`M ${cx - radius} ${cy} A ${radius} ${radius} 0 0 1 ${cx + radius} ${cy}`}
            fill="none"
            stroke="#e0f2fe"
            strokeWidth="12"
            strokeLinecap="round"
          />
          {/* Active Progress Arc */}
          <path
            d={`M ${cx - radius} ${cy} A ${radius} ${radius} 0 0 1 ${cx + radius} ${cy}`}
            fill="none"
            stroke={accentColor}
            strokeWidth="12"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            style={{ transition: 'stroke-dashoffset 180ms cubic-bezier(0.16, 1, 0.3, 1)' }}
          />
          {/* Ticks */}
          {ticks.map((tk) => {
            const a = Math.PI * (1 - tk);
            const x1 = cx + (radius - 10) * Math.cos(a);
            const y1 = cy - (radius - 10) * Math.sin(a);
            const x2 = cx + (radius - 16) * Math.cos(a);
            const y2 = cy - (radius - 16) * Math.sin(a);
            return (
              <line
                key={tk}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke="#64748b"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
            );
          })}
          {/* Needle */}
          <line
            x1={cx}
            y1={cy}
            x2={nx}
            y2={ny}
            stroke="#0f172a"
            strokeWidth="2.5"
            strokeLinecap="round"
            style={{ transition: 'all 180ms cubic-bezier(0.16, 1, 0.3, 1)' }}
          />
          <circle cx={cx} cy={cy} r="5" fill="#0f172a" />
          <circle cx={cx} cy={cy} r="2" fill="#ffffff" />
        </svg>
      </div>
      <div className="text-center -mt-1">
        <div className="font-mono-num text-2xl font-bold text-slate-950 tracking-tight leading-none">
          {valueText}{' '}
          <span className="text-sm font-semibold text-emerald-700">{unit}</span>
        </div>
        {subText && (
          <div className="font-mono-num text-xs font-medium text-slate-500 mt-1">{subText}</div>
        )}
      </div>
    </div>
  );
};
