import React, { useMemo, useState } from 'react';
import { Download, FileSpreadsheet, TrendingUp, TrendingDown, CreditCard, PiggyBank, Wallet } from 'lucide-react';
import { useFinanceData } from '../hooks/useFinanceData';
import {
  buildMonthlyComparisons,
  calculateCategoryBudgets,
  calculateDebtSummary,
  exportRowsToCSV,
  exportRowsToExcel,
} from '../utils/calculations';
import { formatLAK, getTodayISO } from '../utils/format';
import { StatCard } from '../components/StatCard';
import { PageError, PageLoader } from '../components/PageState';

type ReportGranularity = 'daily' | 'weekly' | 'monthly' | 'yearly';

function formatLocalISO(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function parseSafeLocalDate(isoDate: string): Date {
  const fallback = getTodayISO();
  const target = /^\d{4}-\d{2}-\d{2}$/.test(isoDate) ? isoDate : fallback;
  const parsed = new Date(`${target}T00:00:00`);
  return Number.isNaN(parsed.getTime()) ? new Date(`${fallback}T00:00:00`) : parsed;
}

function getStartOfWeekISO(isoDate: string): string {
  const d = parseSafeLocalDate(isoDate);
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1); // Monday
  d.setDate(diff);
  return formatLocalISO(d);
}

export const ReportsPage: React.FC = () => {
  const { data, loading, error, refresh } = useFinanceData();
  const [granularity, setGranularity] = useState<ReportGranularity>('monthly');
  const [anchorDate, setAnchorDate] = useState<string>(getTodayISO());

  const safeAnchorDate = /^\d{4}-\d{2}-\d{2}$/.test(anchorDate) ? anchorDate : getTodayISO();

  const periodRange = useMemo(() => {
    if (granularity === 'daily') {
      return { start: safeAnchorDate, end: safeAnchorDate, label: `รายวัน (${safeAnchorDate})` };
    }
    if (granularity === 'weekly') {
      const start = getStartOfWeekISO(safeAnchorDate);
      const endDate = parseSafeLocalDate(start);
      endDate.setDate(endDate.getDate() + 6);
      const end = formatLocalISO(endDate);
      return { start, end, label: `รายสัปดาห์ (${start} ถึง ${end})` };
    }
    if (granularity === 'monthly') {
      const ym = safeAnchorDate.slice(0, 7);
      return { start: `${ym}-01`, end: `${ym}-31`, label: `รายเดือน (${ym})` };
    }
    const y = safeAnchorDate.slice(0, 4);
    return { start: `${y}-01-01`, end: `${y}-12-31`, label: `รายปี (${y})` };
  }, [granularity, safeAnchorDate]);

  const filteredIncomes = useMemo(
    () => data.incomes.filter((i) => i.transaction_date >= periodRange.start && i.transaction_date <= periodRange.end),
    [data.incomes, periodRange]
  );
  const filteredExpenses = useMemo(
    () => data.expenses.filter((e) => e.transaction_date >= periodRange.start && e.transaction_date <= periodRange.end),
    [data.expenses, periodRange]
  );
  const filteredDebtPayments = useMemo(
    () => data.debtPayments.filter((p) => p.payment_date >= periodRange.start && p.payment_date <= periodRange.end),
    [data.debtPayments, periodRange]
  );
  const filteredSavings = useMemo(
    () => data.savingsTransactions.filter((s) => s.transaction_date >= periodRange.start && s.transaction_date <= periodRange.end),
    [data.savingsTransactions, periodRange]
  );

  const totalIncome = filteredIncomes.reduce((s, i) => s + Number(i.amount), 0);
  const totalExpense = filteredExpenses.reduce((s, e) => s + Number(e.amount), 0);
  const totalDebtPaid = filteredDebtPayments.reduce((s, p) => s + Number(p.amount), 0);
  const totalSavingsNet = filteredSavings.reduce((s, t) => {
    if (t.transaction_type === 'deposit') return s + Number(t.amount);
    if (t.transaction_type === 'withdraw') return s - Number(t.amount);
    return s;
  }, 0);
  const netRemaining = totalIncome - totalExpense - totalDebtPaid - totalSavingsNet;

  const categoryBreakdown = useMemo(
    () => calculateCategoryBudgets(data.categories, filteredExpenses),
    [data.categories, filteredExpenses]
  );

  const debtSummary = useMemo(
    () => calculateDebtSummary(data.debts, data.debtPayments),
    [data.debts, data.debtPayments]
  );

  const monthlyComparisons = useMemo(
    () =>
      buildMonthlyComparisons(
        data.monthlyPlans,
        data.incomes,
        data.expenses,
        data.debtPayments,
        data.savingsTransactions,
        debtSummary.initialTotal
      ),
    [
      data.monthlyPlans,
      data.incomes,
      data.expenses,
      data.debtPayments,
      data.savingsTransactions,
      debtSummary.initialTotal,
    ]
  );

  const buildExportRows = () =>
    monthlyComparisons.map((c) => ({
      เดือน: c.label,
      รายได้ตามแผน: c.plan.planned_income,
      รายได้จริง: c.actualIncome,
      รายจ่ายตามแผน: c.plan.planned_expense,
      รายจ่ายจริง: c.actualExpense,
      จ่ายหนี้ตามแผน: c.plan.planned_debt_payment,
      จ่ายหนี้จริง: c.actualDebtPayment,
      เงินเก็บตามแผน: c.plan.planned_savings,
      เงินเก็บสุทธิจริง: c.actualSavingsNet,
      หนี้คงเหลือ: c.projectedDebtRemaining,
      เงินออมสะสมจริง: c.cumulativeSavingsActual,
      เงินที่ยังไม่ได้จัดสรร: c.plan.unallocated_amount,
    }));

  const handleExportCSV = () => {
    exportRowsToCSV(`finance-report-${getTodayISO()}.csv`, buildExportRows());
  };

  const handleExportExcel = () => {
    exportRowsToExcel(`finance-report-${getTodayISO()}.xlsx`, 'รายงานการเงิน', buildExportRows());
  };

  if (loading) {
    return <PageLoader label="กำลังโหลดรายงานทางการเงิน..." />;
  }

  if (error) {
    return <PageError message={error} onRetry={() => void refresh()} />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">รายงานทางการเงิน (Reports)</h1>
          <p className="text-sm text-slate-500">สรุปข้อมูล {periodRange.label} และส่งออก CSV / Excel</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCSV}
            disabled={monthlyComparisons.length === 0}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <Download className="w-4 h-4" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={handleExportExcel}
            disabled={monthlyComparisons.length === 0}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
          >
            <FileSpreadsheet className="w-4 h-4" />
            Export Excel
          </button>
        </div>
      </div>

      {/* Period Filters */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-white border border-slate-200 p-4 shadow-xs">
        <div className="flex rounded-xl bg-slate-100 p-1">
          {(
            [
              { id: 'daily', label: 'รายวัน' },
              { id: 'weekly', label: 'รายสัปดาห์' },
              { id: 'monthly', label: 'รายเดือน' },
              { id: 'yearly', label: 'รายปี' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setGranularity(tab.id)}
              className={`rounded-lg px-3 py-1.5 text-xs sm:text-sm font-medium transition-colors ${
                granularity === tab.id ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <label className="text-xs font-medium text-slate-600">อ้างอิงวันที่:</label>
          <input
            type="date"
            value={safeAnchorDate}
            onChange={(e) => setAnchorDate(e.target.value || getTodayISO())}
            className="rounded-xl border border-slate-200 px-3 py-1.5 text-sm focus:border-blue-500 focus:outline-none"
          />
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
        <StatCard title="รายรับรวม" value={formatLAK(totalIncome)} icon={TrendingUp} tone="blue" />
        <StatCard title="รายจ่ายรวม" value={formatLAK(totalExpense)} icon={TrendingDown} tone="red" />
        <StatCard title="ยอดชำระหนี้" value={formatLAK(totalDebtPaid)} icon={CreditCard} tone="red" />
        <StatCard title="เงินออมสุทธิ" value={formatLAK(totalSavingsNet)} icon={PiggyBank} tone="green" />
        <StatCard
          title="เงินคงเหลือสุทธิ"
          value={formatLAK(netRemaining)}
          icon={Wallet}
          tone={netRemaining >= 0 ? 'blue' : 'red'}
        />
      </div>

      {/* Category Breakdown */}
      <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-xs">
        <h2 className="text-base font-semibold text-slate-900 mb-4">
          รายจ่ายแยกหมวดหมู่ ({periodRange.label})
        </h2>
        {loading ? (
          <p className="py-8 text-center text-sm text-slate-500">กำลังโหลดข้อมูล...</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="border-b border-slate-200 text-xs text-slate-500 uppercase">
                <tr>
                  <th className="py-3 pr-3">หมวดหมู่</th>
                  <th className="py-3 px-3 text-right">งบประมาณ/เดือน</th>
                  <th className="py-3 pl-3 text-right">ใช้จ่ายจริงในช่วงที่เลือก</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {categoryBreakdown.map((b) => (
                  <tr key={b.category.id}>
                    <td className="py-3 pr-3 font-medium text-slate-900">{b.category.name}</td>
                    <td className="py-3 px-3 text-right text-slate-600">{formatLAK(b.budget)}</td>
                    <td className="py-3 pl-3 text-right font-semibold text-rose-700">
                      {formatLAK(b.spent)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
