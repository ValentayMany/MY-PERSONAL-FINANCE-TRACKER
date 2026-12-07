import React, { useMemo, useState } from 'react';
import { PiggyBank, ShieldAlert, ArrowLeftRight, Plus, Pencil, Trash2 } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { useFinanceData } from '../hooks/useFinanceData';
import {
  createSavingsTransaction,
  deleteSavingsTransaction,
  transferBetweenSavings,
  updateSavingsTransaction,
} from '../services/financeService';
import type { SavingsTransaction, SavingsTransactionType } from '../types/finance';
import { calculateSavingsBalances } from '../utils/calculations';
import { formatDateThai, formatLAK, getTodayISO, parsePositiveInt } from '../utils/format';
import { SAVINGS_TARGETS } from '../constants/financialPlan';
import { StatCard } from '../components/StatCard';
import { ConfirmModal } from '../components/ConfirmModal';
import { PageError } from '../components/PageState';
import { Pagination } from '../components/Pagination';

const TX_TYPE_LABEL: Record<SavingsTransactionType, string> = {
  deposit: 'ฝากเงิน',
  withdraw: 'ถอนเงิน',
  transfer_in: 'โอนเข้า',
  transfer_out: 'โอนออก',
};

export const SavingsPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const { data, loading, error, refresh } = useFinanceData();

  const summary = useMemo(
    () => calculateSavingsBalances(data.savingsAccounts, data.savingsTransactions),
    [data.savingsAccounts, data.savingsTransactions]
  );

  const accountById = useMemo(() => {
    const map = new Map<string, string>();
    data.savingsAccounts.forEach((a) => map.set(a.id, a.account_name));
    return map;
  }, [data.savingsAccounts]);

  const [mode, setMode] = useState<'transaction' | 'transfer'>('transaction');
  const [editing, setEditing] = useState<SavingsTransaction | null>(null);
  const [accountId, setAccountId] = useState('');
  const [txType, setTxType] = useState<'deposit' | 'withdraw'>('deposit');
  const [amount, setAmount] = useState('');
  const [txDate, setTxDate] = useState(getTodayISO());
  const [note, setNote] = useState('');

  // Transfer fields
  const [fromAccountId, setFromAccountId] = useState('');
  const [toAccountId, setToAccountId] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<SavingsTransaction | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);

  const uniqueAccounts = useMemo(() => {
    const seen = new Set<string>();
    return data.savingsAccounts.filter((a) => {
      const key = `${a.account_type}::${a.account_name.trim()}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [data.savingsAccounts]);

  const effectiveAccountId = accountId || uniqueAccounts[0]?.id || '';
  const effectiveFromId = fromAccountId || uniqueAccounts[0]?.id || '';
  const effectiveToId =
    toAccountId && toAccountId !== effectiveFromId
      ? toAccountId
      : uniqueAccounts.find((a) => a.id !== effectiveFromId)?.id || '';

  const totalPages = Math.max(1, Math.ceil(data.savingsTransactions.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedTransactions = useMemo(
    () => data.savingsTransactions.slice((safePage - 1) * pageSize, safePage * pageSize),
    [data.savingsTransactions, safePage, pageSize]
  );

  const resetForm = () => {
    setEditing(null);
    setAmount('');
    setTxDate(getTodayISO());
    setNote('');
  };

  const handleEdit = (tx: SavingsTransaction) => {
    if (tx.transaction_type === 'transfer_in' || tx.transaction_type === 'transfer_out') {
      showToast('รายการโอนระหว่างบัญชีไม่สามารถแก้ไขประเภทได้ กรุณาลบและโอนใหม่หากต้องการแก้ไข', 'warning');
      return;
    }
    setMode('transaction');
    setEditing(tx);
    setAccountId(tx.savings_account_id);
    setTxType(tx.transaction_type);
    setAmount(String(tx.amount));
    setTxDate(tx.transaction_date);
    setNote(tx.note ?? '');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || submitting) return;

    const numAmount = parsePositiveInt(amount);
    if (numAmount <= 0) {
      showToast('กรุณาระบุจำนวนเงินที่มากกว่า 0', 'error');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'transfer') {
        if (!effectiveFromId || !effectiveToId || effectiveFromId === effectiveToId) {
          showToast('กรุณาเลือกบัญชีต้นทางและปลายทางที่แตกต่างกัน', 'error');
          setSubmitting(false);
          return;
        }
        await transferBetweenSavings(user.id, {
          fromAccountId: effectiveFromId,
          toAccountId: effectiveToId,
          amount: numAmount,
          transaction_date: txDate,
          note,
        });
        showToast('โอนเงินระหว่างบัญชีออมเรียบร้อยแล้ว (ไม่นับเป็นรายรับ/รายจ่ายซ้ำ)');
      } else if (editing) {
        await updateSavingsTransaction(editing.id, user.id, {
          savings_account_id: effectiveAccountId,
          transaction_type: txType,
          amount: numAmount,
          transaction_date: txDate,
          note,
        });
        showToast('แก้ไขรายการเงินออมเรียบร้อยแล้ว');
      } else {
        await createSavingsTransaction(user.id, {
          savings_account_id: effectiveAccountId,
          transaction_type: txType,
          amount: numAmount,
          transaction_date: txDate,
          note,
        });
        showToast('บันทึกรายการเงินออมเรียบร้อยแล้ว');
      }
      resetForm();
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
      await deleteSavingsTransaction(deleteTarget.id, user.id);
      showToast('ลบรายการเงินออมเรียบร้อยแล้ว');
      setDeleteTarget(null);
      await refresh();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'ไม่สามารถลบรายการได้', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const emergencyPct = Math.max(
    0,
    Math.min(100, Math.round((summary.emergencyBalance / SAVINGS_TARGETS.EMERGENCY_FUND) * 100))
  );
  const novPct = Math.max(
    0,
    Math.min(100, Math.round((summary.totalSavings / SAVINGS_TARGETS.NOV_2027_TOTAL) * 100))
  );
  const decPct = Math.max(
    0,
    Math.min(100, Math.round((summary.totalSavings / SAVINGS_TARGETS.DEC_2027_TOTAL) * 100))
  );

  if (error) {
    return <PageError message={error} onRetry={() => void refresh()} />;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">จัดการเงินออม (Savings Tracker)</h1>
        <p className="text-sm text-slate-500">
          เงินฉุกเฉินนับรวมอยู่ในเงินเก็บทั้งหมด • การโอนระหว่างบัญชีไม่นับเป็นรายรับ/รายจ่ายซ้ำ
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          title="เงินเก็บรวมทั้งหมด"
          value={formatLAK(summary.totalSavings)}
          subtitle="เงินเก็บทั่วไป + เงินฉุกเฉิน"
          icon={PiggyBank}
          tone="green"
        />
        <StatCard
          title="เงินเก็บทั่วไป"
          value={formatLAK(summary.generalBalance)}
          icon={PiggyBank}
          tone="blue"
        />
        <StatCard
          title="เงินฉุกเฉิน"
          value={formatLAK(summary.emergencyBalance)}
          subtitle={`เป้าหมาย ${formatLAK(SAVINGS_TARGETS.EMERGENCY_FUND)}`}
          icon={ShieldAlert}
          tone="amber"
        />
      </div>

      {/* Progress Bars */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-xs">
          <div className="flex justify-between text-sm">
            <span className="font-semibold text-slate-900">เป้าหมายเงินฉุกเฉิน</span>
            <span className="font-bold text-amber-700">{emergencyPct}%</span>
          </div>
          <div className="mt-2 h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
            <div className="h-full bg-amber-500 rounded-full" style={{ width: `${emergencyPct}%` }} />
          </div>
          <p className="mt-2 text-xs text-slate-500">
            {formatLAK(summary.emergencyBalance)} / {formatLAK(SAVINGS_TARGETS.EMERGENCY_FUND)}
          </p>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-xs">
          <div className="flex justify-between text-sm">
            <span className="font-semibold text-slate-900">เป้าหมาย พ.ย. 2027</span>
            <span className="font-bold text-emerald-700">{novPct}%</span>
          </div>
          <div className="mt-2 h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
            <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${novPct}%` }} />
          </div>
          <p className="mt-2 text-xs text-slate-500">
            {formatLAK(summary.totalSavings)} / {formatLAK(SAVINGS_TARGETS.NOV_2027_TOTAL)}
          </p>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-xs">
          <div className="flex justify-between text-sm">
            <span className="font-semibold text-slate-900">เป้าหมาย ธ.ค. 2027</span>
            <span className="font-bold text-emerald-700">{decPct}%</span>
          </div>
          <div className="mt-2 h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
            <div className="h-full bg-emerald-600 rounded-full" style={{ width: `${decPct}%` }} />
          </div>
          <p className="mt-2 text-xs text-slate-500">
            {formatLAK(summary.totalSavings)} / {formatLAK(SAVINGS_TARGETS.DEC_2027_TOTAL)}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Form */}
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl bg-white border border-slate-200 p-5 shadow-xs space-y-4 h-fit"
        >
          <div className="grid grid-cols-2 rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => {
                setMode('transaction');
                resetForm();
              }}
              className={`rounded-lg py-2 text-xs font-semibold ${
                mode === 'transaction' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              ฝาก / ถอน
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('transfer');
                resetForm();
              }}
              className={`rounded-lg py-2 text-xs font-semibold ${
                mode === 'transfer' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              โอนระหว่างบัญชี
            </button>
          </div>

          {mode === 'transaction' ? (
            <>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">บัญชีเงินออม</label>
                <select
                  value={effectiveAccountId}
                  onChange={(e) => setAccountId(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-blue-500 focus:outline-none"
                >
                  {uniqueAccounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.account_name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">ประเภทรายการ</label>
                <select
                  value={txType}
                  onChange={(e) => setTxType(e.target.value as 'deposit' | 'withdraw')}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-blue-500 focus:outline-none"
                >
                  <option value="deposit">ฝากเงิน</option>
                  <option value="withdraw">ถอนเงิน</option>
                </select>
              </div>
            </>
          ) : (
            <>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">จากบัญชี</label>
                <select
                  value={effectiveFromId}
                  onChange={(e) => setFromAccountId(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-blue-500 focus:outline-none"
                >
                  {uniqueAccounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.account_name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">ไปยังบัญชี</label>
                <select
                  value={effectiveToId}
                  onChange={(e) => setToAccountId(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-blue-500 focus:outline-none"
                >
                  {uniqueAccounts
                    .filter((a) => a.id !== effectiveFromId)
                    .map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.account_name}
                      </option>
                    ))}
                </select>
              </div>
            </>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">จำนวนเงิน (กีบ)</label>
            <input
              type="number"
              required
              min={1}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="เช่น 1400000"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">วันที่</label>
            <input
              type="date"
              required
              value={txDate}
              onChange={(e) => setTxDate(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">หมายเหตุ</label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="เช่น เก็บออมประจำเดือน"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div className="flex gap-2">
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 flex items-center justify-center gap-2 rounded-xl bg-emerald-600 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              {mode === 'transfer' ? <ArrowLeftRight className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
              {submitting
                ? 'กำลังบันทึก...'
                : mode === 'transfer'
                ? 'ยืนยันการโอน'
                : editing
                ? 'บันทึกการแก้ไข'
                : 'บันทึกรายการ'}
            </button>
            {editing && (
              <button
                type="button"
                onClick={resetForm}
                className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50"
              >
                ยกเลิก
              </button>
            )}
          </div>
        </form>

        {/* History */}
        <div className="lg:col-span-2 rounded-2xl bg-white border border-slate-200 p-5 shadow-xs">
          <h2 className="text-base font-semibold text-slate-900 mb-4">ประวัติธุรกรรมเงินออม</h2>
          {loading ? (
            <p className="py-10 text-center text-sm text-slate-500">กำลังโหลดข้อมูล...</p>
          ) : data.savingsTransactions.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-400">
              ยังไม่มีรายการเงินออม
            </div>
          ) : (
            <>
              {/* Mobile Cards */}
              <div className="md:hidden space-y-3">
                {paginatedTransactions.map((tx) => {
                  const isPositive =
                    tx.transaction_type === 'deposit' || tx.transaction_type === 'transfer_in';
                  return (
                    <div
                      key={tx.id}
                      className="rounded-2xl border border-slate-200 p-4 space-y-2 bg-slate-50/50"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-900 truncate">
                            {accountById.get(tx.savings_account_id) ?? '-'}
                          </p>
                          <p className="text-xs text-slate-500">{formatDateThai(tx.transaction_date)}</p>
                        </div>
                        <p
                          className={`font-bold tabular-nums shrink-0 ${
                            isPositive ? 'text-emerald-700' : 'text-rose-700'
                          }`}
                        >
                          {isPositive ? '+' : '-'}
                          {formatLAK(tx.amount)}
                        </p>
                      </div>
                      {tx.note && <p className="text-xs text-slate-600">{tx.note}</p>}
                      <div className="flex items-center justify-between pt-1">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${
                            tx.transaction_type === 'deposit'
                              ? 'bg-emerald-50 text-emerald-700'
                              : tx.transaction_type === 'withdraw'
                              ? 'bg-rose-50 text-rose-700'
                              : 'bg-blue-50 text-blue-700'
                          }`}
                        >
                          {TX_TYPE_LABEL[tx.transaction_type]}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleEdit(tx)}
                            className="rounded-lg p-2 text-slate-500 hover:bg-blue-50 hover:text-blue-600"
                            aria-label="แก้ไข"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(tx)}
                            className="rounded-lg p-2 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                            aria-label="ลบ"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop Table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="border-b border-slate-200 text-xs text-slate-500 uppercase">
                    <tr>
                      <th className="py-3 pr-3">วันที่</th>
                      <th className="py-3 px-3">บัญชี</th>
                      <th className="py-3 px-3">ประเภท</th>
                      <th className="py-3 px-3">หมายเหตุ</th>
                      <th className="py-3 px-3 text-right">จำนวนเงิน</th>
                      <th className="py-3 pl-3 text-right">จัดการ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {paginatedTransactions.map((tx) => {
                      const isPositive =
                        tx.transaction_type === 'deposit' || tx.transaction_type === 'transfer_in';
                      return (
                        <tr key={tx.id} className="hover:bg-slate-50">
                          <td className="py-3 pr-3 whitespace-nowrap text-slate-600">
                            {formatDateThai(tx.transaction_date)}
                          </td>
                          <td className="py-3 px-3 font-medium text-slate-900">
                            {accountById.get(tx.savings_account_id) ?? '-'}
                          </td>
                          <td className="py-3 px-3">
                            <span
                              className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${
                                tx.transaction_type === 'deposit'
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : tx.transaction_type === 'withdraw'
                                  ? 'bg-rose-50 text-rose-700'
                                  : 'bg-blue-50 text-blue-700'
                              }`}
                            >
                              {TX_TYPE_LABEL[tx.transaction_type]}
                            </span>
                          </td>
                          <td className="py-3 px-3 text-slate-600">{tx.note || '-'}</td>
                          <td
                            className={`py-3 px-3 text-right font-semibold whitespace-nowrap tabular-nums ${
                              isPositive ? 'text-emerald-700' : 'text-rose-700'
                            }`}
                          >
                            {isPositive ? '+' : '-'}
                            {formatLAK(tx.amount)}
                          </td>
                          <td className="py-3 pl-3 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => handleEdit(tx)}
                              className="p-1.5 text-slate-400 hover:text-blue-600"
                              title="แก้ไข"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(tx)}
                              className="p-1.5 text-slate-400 hover:text-rose-600"
                              title="ลบ"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <Pagination
                totalItems={data.savingsTransactions.length}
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
        title="ยืนยันการลบรายการเงินออม"
        message={
          deleteTarget?.transaction_type === 'transfer_in' ||
          deleteTarget?.transaction_type === 'transfer_out'
            ? `ต้องการลบรายการ ${TX_TYPE_LABEL[deleteTarget.transaction_type]} จำนวน ${formatLAK(deleteTarget.amount)} ใช่หรือไม่? (หมายเหตุ: การลบรายการโอนจะลบเฉพาะฝั่งนี้ หากต้องการยกเลิกการโอนทั้งหมด กรุณาลบรายการคู่โอนในอีกบัญชีด้วย)`
            : `ต้องการลบรายการ ${TX_TYPE_LABEL[deleteTarget?.transaction_type ?? 'deposit']} จำนวน ${formatLAK(deleteTarget?.amount ?? 0)} ใช่หรือไม่?`
        }
        loading={deleting}
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
