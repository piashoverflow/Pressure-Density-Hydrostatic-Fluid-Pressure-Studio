import React from 'react';

interface GreenSliderProps {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit: string;
  displayValue?: string;
  disabled?: boolean;
  minLabel?: string;
  maxLabel?: string;
  onChange: (value: number) => void;
}

export const GreenSlider: React.FC<GreenSliderProps> = ({
  id,
  label,
  value,
  min,
  max,
  step = 1,
  unit,
  displayValue,
  disabled = false,
  minLabel,
  maxLabel,
  onChange,
}) => {
  const clamped = Math.min(max, Math.max(min, value));
  const percent = max > min ? ((clamped - min) / (max - min)) * 100 : 0;

  return (
    <div className={`space-y-2 ${disabled ? 'opacity-50 pointer-events-none' : ''}`}>
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={id} className="text-[13px] font-semibold text-slate-900 leading-snug">
          {label}
        </label>
        <span className="font-mono-num text-sm font-bold text-emerald-700 whitespace-nowrap shrink-0">
          {displayValue ?? value} <span className="text-xs font-semibold text-slate-600">{unit}</span>
        </span>
      </div>
      <div className="relative flex items-center py-0.5">
        <input
          id={id}
          type="range"
          min={min}
          max={max}
          step={step}
          value={clamped}
          disabled={disabled}
          onChange={(e) => onChange(parseFloat(e.target.value))}
          className="emerald-slider"
          style={{
            background: `linear-gradient(to right, #059669 0%, #059669 ${percent}%, #d1fae5 ${percent}%, #d1fae5 100%)`,
          }}
        />
      </div>
      {(minLabel || maxLabel) && (
        <div className="flex justify-between text-[11px] font-medium text-slate-500 font-mono-num">
          <span>{minLabel}</span>
          <span>{maxLabel}</span>
        </div>
      )}
    </div>
  );
};
