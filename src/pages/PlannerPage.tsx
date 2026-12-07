import React, { useEffect, useMemo, useState } from 'react';
import { Pencil, X, Save } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { useFinanceData } from '../hooks/useFinanceData';
import { updateMonthlyPlan } from '../services/financeService';
import type { MonthlyComparison } from '../types/finance';
import { buildMonthlyComparisons, calculateDebtSummary } from '../utils/calculations';
import { formatFullMonthYear, formatNumber, parsePositiveInt } from '../utils/format';
import { PageError } from '../components/PageState';
import { Pagination } from '../components/Pagination';

export const PlannerPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const { data, loading, error, refresh } = useFinanceData();

  const debtSummary = useMemo(
    () => calculateDebtSummary(data.debts, data.debtPayments),
    [data.debts, data.debtPayments]
  );

  const comparisons = useMemo(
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

  const [selected, setSelected] = useState<MonthlyComparison | null>(null);
  const [plannedIncome, setPlannedIncome] = useState('');
  const [plannedExpense, setPlannedExpense] = useState('');
  const [plannedDebt, setPlannedDebt] = useState('');
  const [plannedSavings, setPlannedSavings] = useState('');
  const [unallocated, setUnallocated] = useState('');
  const [saving, setSaving] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);

  const totalPages = Math.max(1, Math.ceil(comparisons.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedComparisons = useMemo(
    () => comparisons.slice((safePage - 1) * pageSize, safePage * pageSize),
    [comparisons, safePage, pageSize]
  );

  useEffect(() => {
    if (!selected) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) setSelected(null);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selected, saving]);

  const openEditor = (row: MonthlyComparison) => {
    setSelected(row);
    setPlannedIncome(String(row.plan.planned_income));
    setPlannedExpense(String(row.plan.planned_expense));
    setPlannedDebt(String(row.plan.planned_debt_payment));
    setPlannedSavings(String(row.plan.planned_savings));
    setUnallocated(String(row.plan.unallocated_amount));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !selected || saving) return;

    setSaving(true);
    try {
      await updateMonthlyPlan(selected.plan.id, user.id, {
        planned_income: parsePositiveInt(plannedIncome),
        planned_expense: parsePositiveInt(plannedExpense),
        planned_debt_payment: parsePositiveInt(plannedDebt),
        planned_savings: parsePositiveInt(plannedSavings),
        unallocated_amount: parsePositiveInt(unallocated),
      });
      showToast(`อัปเดตแผนเดือน ${selected.label} เรียบร้อยแล้ว`);
      setSelected(null);
      await refresh();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'ไม่สามารถบันทึกแผนได้', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (error) {
    return <PageError message={error} onRetry={() => void refresh()} />;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">แผนการเงินรายเดือน (15 เดือน)</h1>
        <p className="text-sm text-slate-500">
          ต.ค. 2026 – ธ.ค. 2027 • แยกข้อมูลตามแผน (Planned) และเกิดขึ้นจริง (Actual) อย่างชัดเจน
        </p>
      </div>

      <div className="rounded-2xl bg-white border border-slate-200 shadow-xs overflow-hidden">
        {loading ? (
          <p className="py-12 text-center text-sm text-slate-500">กำลังโหลดแผนรายเดือน...</p>
        ) : (
          <>
            {/* Mobile Cards */}
            <div className="md:hidden divide-y divide-slate-100">
              {paginatedComparisons.map((row) => (
                <div key={row.plan.id} className="p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-base font-bold text-slate-900">{row.label}</span>
                    <button
                      type="button"
                      onClick={() => openEditor(row)}
                      className="inline-flex items-center gap-1 rounded-xl bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      แก้ไขแผน
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="rounded-xl bg-slate-50 p-2.5">
                      <p className="text-slate-500">รายรับ (แผน / จริง)</p>
                      <p className="font-semibold text-blue-700 mt-0.5 tabular-nums">
                        {formatNumber(row.plan.planned_income)} / {formatNumber(row.actualIncome)}
                      </p>
                    </div>
                    <div className="rounded-xl bg-slate-50 p-2.5">
                      <p className="text-slate-500">รายจ่าย (แผน / จริง)</p>
                      <p className="font-semibold text-rose-700 mt-0.5 tabular-nums">
                        {formatNumber(row.plan.planned_expense)} / {formatNumber(row.actualExpense)}
                      </p>
                    </div>
                    <div className="rounded-xl bg-slate-50 p-2.5">
                      <p className="text-slate-500">จ่ายหนี้ (แผน / จริง)</p>
                      <p className="font-semibold text-rose-600 mt-0.5 tabular-nums">
                        {formatNumber(row.plan.planned_debt_payment)} / {formatNumber(row.actualDebtPayment)}
                      </p>
                    </div>
                    <div className="rounded-xl bg-slate-50 p-2.5">
                      <p className="text-slate-500">เงินเก็บ (แผน / จริง)</p>
                      <p className="font-semibold text-emerald-700 mt-0.5 tabular-nums">
                        {formatNumber(row.plan.planned_savings)} / {formatNumber(row.actualSavingsNet)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center justify-between text-xs text-slate-600 pt-1">
                    <span>หนี้คงเหลือ: <strong className="text-slate-900">{formatNumber(row.projectedDebtRemaining)}</strong></span>
                    <span>ยังไม่จัดสรร: <strong className="text-amber-700">{formatNumber(row.plan.unallocated_amount)}</strong></span>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-xs sm:text-sm text-right">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="py-3 px-3 text-left sticky left-0 bg-slate-50">เดือน</th>
                    <th className="py-3 px-3">รายได้ (แผน/จริง)</th>
                    <th className="py-3 px-3">รายจ่าย (แผน/จริง)</th>
                    <th className="py-3 px-3">จ่ายหนี้ (แผน/จริง)</th>
                    <th className="py-3 px-3">เงินเก็บ (แผน/จริง)</th>
                    <th className="py-3 px-3">หนี้คงเหลือ</th>
                    <th className="py-3 px-3">ออมสะสม (แผน/จริง)</th>
                    <th className="py-3 px-3">ยังไม่จัดสรร</th>
                    <th className="py-3 px-3 text-center">แก้ไข</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {paginatedComparisons.map((row) => (
                    <tr key={row.plan.id} className="group hover:bg-slate-50">
                      <td className="py-3 px-3 text-left font-semibold text-slate-900 whitespace-nowrap sticky left-0 bg-white group-hover:bg-slate-50 border-r border-slate-100">
                        {row.label}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <p className="text-slate-500">{formatNumber(row.plan.planned_income)}</p>
                        <p className="font-semibold text-blue-700">{formatNumber(row.actualIncome)}</p>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <p className="text-slate-500">{formatNumber(row.plan.planned_expense)}</p>
                        <p className="font-semibold text-rose-700">{formatNumber(row.actualExpense)}</p>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <p className="text-slate-500">{formatNumber(row.plan.planned_debt_payment)}</p>
                        <p className="font-semibold text-rose-600">{formatNumber(row.actualDebtPayment)}</p>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <p className="text-slate-500">{formatNumber(row.plan.planned_savings)}</p>
                        <p className="font-semibold text-emerald-700">{formatNumber(row.actualSavingsNet)}</p>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap font-semibold text-slate-800">
                        {formatNumber(row.projectedDebtRemaining)}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <p className="text-slate-500">{formatNumber(row.cumulativeSavingsPlanned)}</p>
                        <p className="font-semibold text-emerald-700">
                          {formatNumber(row.cumulativeSavingsActual)}
                        </p>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap text-amber-700 font-medium">
                        {formatNumber(row.plan.unallocated_amount)}
                      </td>
                      <td className="py-3 px-3 text-center">
                        <button
                          type="button"
                          onClick={() => openEditor(row)}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-blue-50 hover:text-blue-600"
                          title="แก้ไขแผนเดือนนี้"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="px-4 pb-4">
              <Pagination
                totalItems={comparisons.length}
                pageSize={pageSize}
                currentPage={safePage}
                onPageChange={setPage}
                onPageSizeChange={setPageSize}
              />
            </div>
          </>
        )}
      </div>

      {/* Modal Editor */}
      {selected && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget && !saving) setSelected(null);
          }}
        >
          <form
            role="dialog"
            aria-modal="true"
            aria-labelledby="planner-modal-title"
            onSubmit={handleSave}
            className="w-full max-w-lg rounded-2xl bg-white border border-slate-200 p-6 shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 id="planner-modal-title" className="text-lg font-bold text-slate-900">
                แก้ไขแผนเดือน {formatFullMonthYear(selected.plan.year, selected.plan.month)}
              </h2>
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label="ปิดหน้าต่าง"
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">รายได้ตามแผน (กีบ)</label>
                <input
                  type="number"
                  min={0}
                  required
                  value={plannedIncome}
                  onChange={(e) => setPlannedIncome(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">ค่าใช้จ่ายตามแผน (กีบ)</label>
                <input
                  type="number"
                  min={0}
                  required
                  value={plannedExpense}
                  onChange={(e) => setPlannedExpense(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">จ่ายหนี้ตามแผน (กีบ)</label>
                <input
                  type="number"
                  min={0}
                  required
                  value={plannedDebt}
                  onChange={(e) => setPlannedDebt(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">เงินเก็บตามแผน (กีบ)</label>
                <input
                  type="number"
                  min={0}
                  required
                  value={plannedSavings}
                  onChange={(e) => setPlannedSavings(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  เงินที่ยังไม่ได้จัดสรร (กีบ)
                </label>
                <input
                  type="number"
                  min={0}
                  required
                  value={unallocated}
                  onChange={(e) => setUnallocated(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                disabled={saving}
                className="flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                {saving ? 'กำลังบันทึก...' : 'บันทึกการแก้ไข'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
