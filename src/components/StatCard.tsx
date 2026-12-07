import React from 'react';
import type { LucideIcon } from 'lucide-react';

export type CardTone = 'blue' | 'red' | 'green' | 'amber' | 'slate';

interface StatCardProps {
  title: string;
  value: string;
  subtitle?: string;
  icon: LucideIcon;
  tone?: CardTone;
}

const TONE_MAP: Record<CardTone, { bg: string; iconBg: string; iconText: string; valueText: string }> = {
  blue: {
    bg: 'bg-white border-slate-200',
    iconBg: 'bg-blue-50',
    iconText: 'text-blue-600',
    valueText: 'text-blue-700',
  },
  red: {
    bg: 'bg-white border-slate-200',
    iconBg: 'bg-rose-50',
    iconText: 'text-rose-600',
    valueText: 'text-rose-700',
  },
  green: {
    bg: 'bg-white border-slate-200',
    iconBg: 'bg-emerald-50',
    iconText: 'text-emerald-600',
    valueText: 'text-emerald-700',
  },
  amber: {
    bg: 'bg-white border-slate-200',
    iconBg: 'bg-amber-50',
    iconText: 'text-amber-600',
    valueText: 'text-amber-700',
  },
  slate: {
    bg: 'bg-white border-slate-200',
    iconBg: 'bg-slate-100',
    iconText: 'text-slate-700',
    valueText: 'text-slate-900',
  },
};

export const StatCard: React.FC<StatCardProps> = ({
  title,
  value,
  subtitle,
  icon: Icon,
  tone = 'slate',
}) => {
  const styles = TONE_MAP[tone];
  return (
    <div className={`rounded-2xl border p-4 sm:p-5 shadow-xs transition-all hover:shadow-md ${styles.bg}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-slate-500">{title}</p>
          <p className={`mt-1.5 text-lg sm:text-2xl font-bold tracking-tight tabular-nums truncate ${styles.valueText}`}>
            {value}
          </p>
          {subtitle && <p className="mt-1 text-[11px] sm:text-xs text-slate-500 line-clamp-2">{subtitle}</p>}
        </div>
        <div className={`rounded-xl p-2.5 shrink-0 ${styles.iconBg} ${styles.iconText}`}>
          <Icon className="w-5 h-5" />
        </div>
      </div>
    </div>
  );
};
