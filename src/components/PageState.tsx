import React from 'react';
import { AlertCircle, RotateCcw } from 'lucide-react';

export const PageLoader: React.FC<{ label?: string }> = ({ label = 'กำลังโหลดข้อมูล...' }) => (
  <div className="flex flex-col items-center justify-center py-20 gap-3" role="status" aria-live="polite">
    <div className="h-8 w-8 animate-spin rounded-full border-4 border-blue-600 border-t-transparent" />
    <span className="text-sm text-slate-500">{label}</span>
  </div>
);

export const PageError: React.FC<{ message: string; onRetry?: () => void }> = ({
  message,
  onRetry,
}) => (
  <div
    role="alert"
    className="rounded-2xl bg-rose-50 border border-rose-200 p-6 text-rose-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
  >
    <div className="flex items-start gap-3">
      <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
      <div>
        <p className="font-semibold">เกิดข้อผิดพลาดในการโหลดข้อมูล</p>
        <p className="text-sm mt-0.5 text-rose-700">{message}</p>
      </div>
    </div>
    {onRetry && (
      <button
        type="button"
        onClick={onRetry}
        className="inline-flex items-center gap-2 self-start sm:self-auto rounded-xl bg-rose-600 px-4 py-2 text-sm font-medium text-white hover:bg-rose-700 shrink-0"
      >
        <RotateCcw className="w-4 h-4" />
        ลองใหม่
      </button>
    )}
  </div>
);
