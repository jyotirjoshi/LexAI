'use client';

import { cn } from '@/lib/utils';

interface RiskScoreProps {
  score: number;
  size?: 'sm' | 'md' | 'lg';
  showLabel?: boolean;
  showBar?: boolean;
}

export function RiskScore({ score, size = 'md', showLabel = true, showBar = true }: RiskScoreProps) {
  const clampedScore = Math.max(0, Math.min(100, score));

  const isLow = clampedScore <= 30;
  const isModerate = clampedScore > 30 && clampedScore <= 60;
  const isHigh = clampedScore > 60;

  const textColor = isHigh ? 'text-red-600' : isModerate ? 'text-amber-600' : 'text-green-600';
  const barColor = isHigh ? 'bg-red-500' : isModerate ? 'bg-amber-500' : 'bg-green-500';
  const bgColor = isHigh ? 'bg-red-50 border-red-200' : isModerate ? 'bg-amber-50 border-amber-200' : 'bg-green-50 border-green-200';
  const label = isHigh ? 'High Risk' : isModerate ? 'Moderate Risk' : 'Low Risk';

  const sizeClasses = {
    sm: 'text-xl',
    md: 'text-3xl',
    lg: 'text-5xl',
  };

  return (
    <div className={cn('flex flex-col gap-2', size === 'sm' ? 'items-start' : 'items-center')}>
      <div className={cn('border rounded-xl p-3', bgColor, size === 'sm' ? 'p-2' : 'p-4')}>
        <span className={cn('font-bold leading-none', sizeClasses[size], textColor)}>
          {clampedScore}
        </span>
        {size !== 'sm' && (
          <span className={cn('text-sm font-normal ml-0.5', textColor)}>/100</span>
        )}
      </div>

      {showLabel && (
        <span className={cn('font-medium', size === 'sm' ? 'text-xs' : 'text-sm', textColor)}>
          {label}
        </span>
      )}

      {showBar && (
        <div className="w-full">
          <div className={cn('w-full bg-gray-100 rounded-full', size === 'sm' ? 'h-1' : 'h-2')}>
            <div
              className={cn('rounded-full transition-all duration-500', barColor, size === 'sm' ? 'h-1' : 'h-2')}
              style={{ width: `${clampedScore}%` }}
            />
          </div>
          <div className="flex justify-between text-xs text-gray-400 mt-0.5">
            <span>Low</span>
            <span>High</span>
          </div>
        </div>
      )}
    </div>
  );
}

interface RiskGaugeProps {
  score: number;
  className?: string;
}

export function RiskGauge({ score, className }: RiskGaugeProps) {
  const clampedScore = Math.max(0, Math.min(100, score));
  const rotation = (clampedScore / 100) * 180 - 90; // -90 to 90 degrees

  const isHigh = clampedScore > 60;
  const isModerate = clampedScore > 30 && clampedScore <= 60;
  const color = isHigh ? '#dc2626' : isModerate ? '#d97706' : '#16a34a';
  const label = isHigh ? 'High Risk' : isModerate ? 'Moderate' : 'Low Risk';

  return (
    <div className={cn('flex flex-col items-center gap-2', className)}>
      <div className="relative w-32 h-16 overflow-hidden">
        {/* Background arc */}
        <svg viewBox="0 0 120 60" className="w-full">
          <path
            d="M 10 55 A 50 50 0 0 1 110 55"
            fill="none"
            stroke="#e5e7eb"
            strokeWidth="8"
            strokeLinecap="round"
          />
          <path
            d="M 10 55 A 50 50 0 0 1 110 55"
            fill="none"
            stroke={color}
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={`${(clampedScore / 100) * 157} 157`}
          />
          {/* Needle */}
          <g transform={`translate(60, 55) rotate(${rotation})`}>
            <line x1="0" y1="0" x2="0" y2="-40" stroke="#1e3a5f" strokeWidth="2" strokeLinecap="round" />
            <circle cx="0" cy="0" r="4" fill="#1e3a5f" />
          </g>
        </svg>
      </div>
      <div className="text-center">
        <span className="text-2xl font-bold" style={{ color }}>{clampedScore}</span>
        <span className="text-xs text-gray-400">/100</span>
        <p className="text-xs font-medium mt-0.5" style={{ color }}>{label}</p>
      </div>
    </div>
  );
}
