import React, { useMemo, useState } from 'react';
import { CreditCard, Plus, Trash2, CheckCircle2, Calendar } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { useFinanceData } from '../hooks/useFinanceData';
import { createDebtPayment, createDebtPaymentsBatch, deleteDebtPayment } from '../services/financeService';
import type { DebtPayment } from '../types/finance';
import { calculateDebtSummary } from '../utils/calculations';
import { formatDateThai, formatLAK, getTodayISO, parsePositiveInt } from '../utils/format';
import { DEBT_CONFIG } from '../constants/financialPlan';
import { StatCard } from '../components/StatCard';
import { ConfirmModal } from '../components/ConfirmModal';
import { PageError } from '../components/PageState';
import { Pagination } from '../components/Pagination';

const DEBT_SCHEDULE = [
  { label: 'ต.ค. 2026', planned: 1_250_000 },
  { label: 'พ.ย. 2026', planned: 1_250_000 },
  { label: 'ธ.ค. 2026', planned: 1_250_000 },
  { label: 'ม.ค. 2027', planned: 1_250_000 },
  { label: 'ก.พ. 2027', planned: 1_250_000 },
  { label: 'มี.ค. 2027', planned: 750_000 },
  { label: 'เม.ย. 2027 เป็นต้นไป', planned: 0 },
];

export const DebtPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const { data, loading, error, refresh } = useFinanceData();

  const primaryDebt = data.debts[0];
  const summary = useMemo(
    () => calculateDebtSummary(data.debts, data.debtPayments),
    [data.debts, data.debtPayments]
  );

  // For recording initial 2 historical payments without guessing dates
  const [date1, setDate1] = useState('');
  const [date2, setDate2] = useState('');
  const [savingInitial, setSavingInitial] = useState(false);

  // Regular payment form
  const [amount, setAmount] = useState('1250000');
  const [paymentDate, setPaymentDate] = useState(getTodayISO());
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<DebtPayment | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);

  const totalPages = Math.max(1, Math.ceil(data.debtPayments.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedPayments = useMemo(
    () => data.debtPayments.slice((safePage - 1) * pageSize, safePage * pageSize),
    [data.debtPayments, safePage, pageSize]
  );

  const handleRecordInitialTwoPayments = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !primaryDebt || savingInitial) return;
    if (!date1 || !date2) {
      showToast('กรุณาระบุวันที่ชำระจริงทั้ง 2 ครั้ง', 'error');
      return;
    }
    if (data.debtPayments.length > 0) {
      showToast('มีประวัติการชำระหนี้อยู่ในระบบแล้ว', 'warning');
      return;
    }

    setSavingInitial(true);
    try {
      await createDebtPaymentsBatch(user.id, [
        {
          debt_id: primaryDebt.id,
          amount: DEBT_CONFIG.EXPECTED_INSTALLMENT_AMOUNT,
          payment_date: date1,
          note: 'ชำระหนี้งวดที่ 1 (ประวัติเดิม)',
        },
        {
          debt_id: primaryDebt.id,
          amount: DEBT_CONFIG.EXPECTED_INSTALLMENT_AMOUNT,
          payment_date: date2,
          note: 'ชำระหนี้งวดที่ 2 (ประวัติเดิม)',
        },
      ]);
      showToast('บันทึกประวัติการชำระหนี้ 2 งวดแรกเรียบร้อยแล้ว');
      await refresh();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'ไม่สามารถบันทึกประวัติได้', 'error');
    } finally {
      setSavingInitial(false);
    }
  };

  const handleAddPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !primaryDebt || submitting) return;

    const numAmount = parsePositiveInt(amount);
    if (numAmount <= 0) {
      showToast('กรุณาระบุจำนวนเงินที่มากกว่า 0', 'error');
      return;
    }

    setSubmitting(true);
    try {
      await createDebtPayment(user.id, {
        debt_id: primaryDebt.id,
        amount: numAmount,
        payment_date: paymentDate,
        note,
      });
      showToast('บันทึกการชำระหนี้เรียบร้อยแล้ว');
      setNote('');
      await refresh();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการบันทึก', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!user || !deleteTarget) return;
    setDeleting(true);
    try {
      await deleteDebtPayment(deleteTarget.id, user.id);
      showToast('ลบประวัติการชำระหนี้เรียบร้อยแล้ว');
      setDeleteTarget(null);
      await refresh();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'ไม่สามารถลบรายการได้', 'error');
    } finally {
      setDeleting(false);
    }
  };

  if (error) {
    return <PageError message={error} onRetry={() => void refresh()} />;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">ติดตามหนี้สิน (Debt Tracker)</h1>
        <p className="text-sm text-slate-500">
          คำนวณยอดหนี้คงเหลือจากการชำระจริงเท่านั้น • เป้าหมายปลดหนี้ มีนาคม 2027
        </p>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          title="หนี้เริ่มต้น"
          value={formatLAK(summary.initialTotal)}
          icon={CreditCard}
          tone="slate"
        />
        <StatCard
          title="ยอดชำระสะสมจริง"
          value={formatLAK(summary.paidTotal)}
          subtitle={`ชำระแล้ว ${summary.paymentCount} ครั้ง`}
          icon={CheckCircle2}
          tone="green"
        />
        <StatCard
          title="หนี้คงเหลือปัจจุบัน"
          value={formatLAK(summary.remainingTotal)}
          subtitle={`ความคืบหน้า ${summary.progressPercent}%`}
          icon={Calendar}
          tone="red"
        />
      </div>

      {/* Progress Bar */}
      <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-xs">
        <div className="flex items-center justify-between text-sm mb-2">
          <span className="font-semibold text-slate-900">ความคืบหน้าการปลดหนี้</span>
          <span className="font-bold text-emerald-700">{summary.progressPercent}%</span>
        </div>
        <div className="h-3 w-full rounded-full bg-slate-100 overflow-hidden">
          <div
            className="h-full rounded-full bg-emerald-500 transition-all"
            style={{ width: `${summary.progressPercent}%` }}
          />
        </div>
      </div>

      {/* Initial 2 Payments Prompt (only if no payments exist yet, never fabricate dates) */}
      {!loading && primaryDebt && data.debtPayments.length === 0 && (
        <form
          onSubmit={handleRecordInitialTwoPayments}
          className="rounded-2xl bg-amber-50 border border-amber-200 p-5 space-y-4"
        >
          <div>
            <h2 className="text-base font-semibold text-amber-900">
              บันทึกประวัติการชำระหนี้เดิม 2 ครั้ง (ครั้งละ 1,250,000 กีบ)
            </h2>
            <p className="text-xs text-amber-800 mt-1">
              ยังไม่มีประวัติการชำระหนี้ในฐานข้อมูล กรุณาระบุวันที่ชำระจริงทั้ง 2 ครั้งเพื่อบันทึกเป็นประวัติ
              (ระบบจะไม่สมมติวันที่เอง และจะไม่สร้างรายการซ้ำเมื่อบันทึกแล้ว)
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-amber-900 mb-1">
                วันที่ชำระครั้งที่ 1 (1,250,000 กีบ)
              </label>
              <input
                type="date"
                required
                value={date1}
                onChange={(e) => setDate1(e.target.value)}
                className="w-full rounded-xl border border-amber-300 bg-white px-3.5 py-2 text-sm focus:border-amber-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-amber-900 mb-1">
                วันที่ชำระครั้งที่ 2 (1,250,000 กีบ)
              </label>
              <input
                type="date"
                required
                value={date2}
                onChange={(e) => setDate2(e.target.value)}
                className="w-full rounded-xl border border-amber-300 bg-white px-3.5 py-2 text-sm focus:border-amber-500 focus:outline-none"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={savingInitial}
            className="rounded-xl bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-700 disabled:opacity-50"
          >
            {savingInitial ? 'กำลังบันทึก...' : 'บันทึกประวัติการชำระ 2 งวดแรก'}
          </button>
        </form>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Add Payment Form + Target Schedule */}
        <div className="space-y-6">
          <form
            onSubmit={handleAddPayment}
            className="rounded-2xl bg-white border border-slate-200 p-5 shadow-xs space-y-4"
          >
            <h2 className="text-base font-semibold text-slate-900">บันทึกการชำระหนี้เพิ่มเติม</h2>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">จำนวนเงิน (กีบ)</label>
              <input
                type="number"
                required
                min={1}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">วันที่ชำระ</label>
              <input
                type="date"
                required
                value={paymentDate}
                onChange={(e) => setPaymentDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">หมายเหตุ</label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="เช่น ชำระหนี้ประจำเดือน"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-blue-500 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={submitting || !primaryDebt}
              className="w-full flex items-center justify-center gap-2 rounded-xl bg-rose-600 py-2.5 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
            >
              <Plus className="w-4 h-4" />
              {submitting ? 'กำลังบันทึก...' : 'บันทึกการชำระหนี้'}
            </button>
          </form>

          {/* Target Schedule */}
          <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-xs">
            <h2 className="text-base font-semibold text-slate-900 mb-3">ตารางเป้าหมายการจ่ายหนี้</h2>
            <table className="w-full text-sm">
              <thead className="border-b border-slate-200 text-xs text-slate-500">
                <tr>
                  <th className="py-2 text-left">เดือน</th>
                  <th className="py-2 text-right">จ่ายหนี้ตามแผน</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {DEBT_SCHEDULE.map((row) => (
                  <tr key={row.label}>
                    <td className="py-2 text-slate-700">{row.label}</td>
                    <td className="py-2 text-right font-medium text-slate-900">
                      {formatLAK(row.planned)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Payment History */}
        <div className="lg:col-span-2 rounded-2xl bg-white border border-slate-200 p-5 shadow-xs">
          <h2 className="text-base font-semibold text-slate-900 mb-4">ประวัติการชำระหนี้จริง</h2>
          {loading ? (
            <p className="py-10 text-center text-sm text-slate-500">กำลังโหลดข้อมูล...</p>
          ) : data.debtPayments.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-400">
              ยังไม่มีประวัติการชำระหนี้
            </div>
          ) : (
            <>
              {/* Mobile Cards */}
              <div className="md:hidden space-y-3">
                {paginatedPayments.map((p) => (
                  <div
                    key={p.id}
                    className="rounded-2xl border border-slate-200 p-4 flex items-center justify-between gap-3 bg-slate-50/50"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-emerald-700 tabular-nums">
                        {formatLAK(p.amount)}
                      </p>
                      <p className="text-xs text-slate-500">{formatDateThai(p.payment_date)}</p>
                      {p.note && <p className="text-xs text-slate-600 mt-0.5 truncate">{p.note}</p>}
                    </div>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(p)}
                      className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600 shrink-0"
                      aria-label="ลบ"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>

              {/* Desktop Table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="border-b border-slate-200 text-xs text-slate-500 uppercase">
                    <tr>
                      <th className="py-3 pr-3">วันที่ชำระ</th>
                      <th className="py-3 px-3">หมายเหตุ</th>
                      <th className="py-3 px-3 text-right">จำนวนที่ชำระ</th>
                      <th className="py-3 pl-3 text-right">จัดการ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {paginatedPayments.map((p) => (
                      <tr key={p.id} className="hover:bg-slate-50">
                        <td className="py-3 pr-3 whitespace-nowrap text-slate-700">
                          {formatDateThai(p.payment_date)}
                        </td>
                        <td className="py-3 px-3 text-slate-600">{p.note || '-'}</td>
                        <td className="py-3 px-3 text-right font-semibold text-emerald-700 whitespace-nowrap tabular-nums">
                          {formatLAK(p.amount)}
                        </td>
                        <td className="py-3 pl-3 text-right">
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(p)}
                            className="p-1.5 text-slate-400 hover:text-rose-600"
                            title="ลบ"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <Pagination
                totalItems={data.debtPayments.length}
                pageSize={pageSize}
                currentPage={safePage}
                onPageChange={setPage}
                onPageSizeChange={setPageSize}
              />
            </>
          )}
        </div>
      </div>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="ยืนยันการลบประวัติชำระหนี้"
        message={`ต้องการลบรายการชำระหนี้วันที่ ${formatDateThai(deleteTarget?.payment_date ?? '')} จำนวน ${formatLAK(deleteTarget?.amount ?? 0)} ใช่หรือไม่? ยอดหนี้คงเหลือจะถูกคำนวณใหม่ทันที`}
        loading={deleting}
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
