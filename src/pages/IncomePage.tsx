import React, { useMemo, useState } from 'react';
import { Plus, Pencil, Trash2, Search, TrendingUp, Briefcase, Sparkles } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { useFinanceData } from '../hooks/useFinanceData';
import { createIncome, deleteIncome, updateIncome } from '../services/financeService';
import type { IncomeTransaction, IncomeType } from '../types/finance';
import { formatDateThai, formatLAK, getTodayISO, parsePositiveInt } from '../utils/format';
import { ConfirmModal } from '../components/ConfirmModal';
import { StatCard } from '../components/StatCard';
import { PageError } from '../components/PageState';
import { Pagination } from '../components/Pagination';

const INCOME_TYPE_LABEL: Record<IncomeType, string> = {
  salary: 'เงินเดือน (รายได้ประจำ)',
  extra: 'รายได้พิเศษ',
  other: 'รายรับอื่น ๆ',
};

export const IncomePage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const { data, loading, error, refresh } = useFinanceData();

  const [editing, setEditing] = useState<IncomeTransaction | null>(null);
  const [amount, setAmount] = useState('');
  const [incomeType, setIncomeType] = useState<IncomeType>('salary');
  const [description, setDescription] = useState('');
  const [transactionDate, setTransactionDate] = useState(getTodayISO());
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState<string>('all');
  const [deleteTarget, setDeleteTarget] = useState<IncomeTransaction | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);

  const resetForm = () => {
    setEditing(null);
    setAmount('');
    setIncomeType('salary');
    setDescription('');
    setTransactionDate(getTodayISO());
    setNote('');
  };

  const handleEdit = (item: IncomeTransaction) => {
    setEditing(item);
    setAmount(String(item.amount));
    setIncomeType(item.income_type);
    setDescription(item.description);
    setTransactionDate(item.transaction_date);
    setNote(item.note ?? '');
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
      if (editing) {
        await updateIncome(editing.id, user.id, {
          amount: numAmount,
          income_type: incomeType,
          description,
          transaction_date: transactionDate,
          note,
        });
        showToast('แก้ไขรายการรายรับเรียบร้อยแล้ว');
      } else {
        await createIncome(user.id, {
          amount: numAmount,
          income_type: incomeType,
          description,
          transaction_date: transactionDate,
          note,
        });
        showToast('บันทึกรายรับเรียบร้อยแล้ว');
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
      await deleteIncome(deleteTarget.id, user.id);
      showToast('ลบรายการรายรับเรียบร้อยแล้ว');
      setDeleteTarget(null);
      await refresh();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'ไม่สามารถลบรายการได้', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const regularTotal = useMemo(
    () => data.incomes.filter((i) => i.income_type === 'salary').reduce((s, i) => s + Number(i.amount), 0),
    [data.incomes]
  );

  const extraTotal = useMemo(
    () => data.incomes.filter((i) => i.income_type !== 'salary').reduce((s, i) => s + Number(i.amount), 0),
    [data.incomes]
  );

  const filtered = useMemo(() => {
    return data.incomes.filter((item) => {
      if (filterType !== 'all' && item.income_type !== filterType) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const matchDesc = item.description.toLowerCase().includes(q);
        const matchNote = (item.note ?? '').toLowerCase().includes(q);
        if (!matchDesc && !matchNote) return false;
      }
      return true;
    });
  }, [data.incomes, filterType, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginated = useMemo(
    () => filtered.slice((safePage - 1) * pageSize, safePage * pageSize),
    [filtered, safePage, pageSize]
  );

  if (error) {
    return <PageError message={error} onRetry={() => void refresh()} />;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">จัดการรายรับ (Income)</h1>
        <p className="text-sm text-slate-500">บันทึกรายได้ประจำและรายได้พิเศษ (เป้าหมายประจำ 7,500,000 กีบ/เดือน)</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          title="รายรับรวมทั้งหมด"
          value={formatLAK(regularTotal + extraTotal)}
          icon={TrendingUp}
          tone="blue"
        />
        <StatCard
          title="รายได้ประจำ (เงินเดือน)"
          value={formatLAK(regularTotal)}
          icon={Briefcase}
          tone="blue"
        />
        <StatCard
          title="รายได้พิเศษ & อื่น ๆ"
          value={formatLAK(extraTotal)}
          icon={Sparkles}
          tone="green"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Form */}
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl bg-white border border-slate-200 p-5 shadow-xs space-y-4 h-fit"
        >
          <h2 className="text-base font-semibold text-slate-900">
            {editing ? 'แก้ไขรายการรายรับ' : 'บันทึกรายรับใหม่'}
          </h2>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-medium text-slate-600">จำนวนเงิน (กีบ)</label>
              {parsePositiveInt(amount) > 0 && (
                <span className="text-xs font-semibold text-blue-700 tabular-nums">
                  {formatLAK(parsePositiveInt(amount))}
                </span>
              )}
            </div>
            <input
              type="number"
              required
              min={1}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="เช่น 7500000"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-blue-500 focus:outline-none"
            />
            <div className="mt-2 flex flex-wrap gap-1.5">
              {[500_000, 1_000_000, 3_650_000, 7_500_000].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setAmount(String(preset))}
                  className="rounded-lg bg-slate-100 hover:bg-blue-50 hover:text-blue-700 px-2.5 py-1 text-[11px] font-medium text-slate-600 transition-colors"
                >
                  {(preset / 1_000_000).toFixed(preset % 1_000_000 === 0 ? 0 : 2)}M
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">ประเภทรายรับ</label>
            <select
              value={incomeType}
              onChange={(e) => setIncomeType(e.target.value as IncomeType)}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-blue-500 focus:outline-none"
            >
              <option value="salary">เงินเดือน (รายได้ประจำ)</option>
              <option value="extra">รายได้พิเศษ</option>
              <option value="other">รายรับอื่น ๆ</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">วันที่ได้รับ</label>
            <input
              type="date"
              required
              value={transactionDate}
              onChange={(e) => setTransactionDate(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">รายละเอียด</label>
            <input
              type="text"
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="เช่น เงินเดือนประจำเดือน"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">หมายเหตุ (ถ้ามี)</label>
            <textarea
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div className="flex gap-2">
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 flex items-center justify-center gap-2 rounded-xl bg-blue-600 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
            >
              <Plus className="w-4 h-4" />
              {submitting ? 'กำลังบันทึก...' : editing ? 'บันทึกการแก้ไข' : 'เพิ่มรายรับ'}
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

        {/* Table */}
        <div className="lg:col-span-2 rounded-2xl bg-white border border-slate-200 p-5 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row gap-3 justify-between">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-2.5" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="ค้นหารายรับ..."
                className="w-full rounded-xl border border-slate-200 pl-9 pr-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              />
            </div>
            <select
              value={filterType}
              onChange={(e) => {
                setFilterType(e.target.value);
                setPage(1);
              }}
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            >
              <option value="all">ทุกประเภท</option>
              <option value="salary">เงินเดือน (รายได้ประจำ)</option>
              <option value="extra">รายได้พิเศษ</option>
              <option value="other">รายรับอื่น ๆ</option>
            </select>
          </div>

          {loading ? (
            <p className="py-10 text-center text-sm text-slate-500">กำลังโหลดข้อมูล...</p>
          ) : filtered.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-400">
              ยังไม่มีรายการรายรับที่ตรงกับเงื่อนไข
            </div>
          ) : (
            <>
              {/* Mobile Cards */}
              <div className="md:hidden space-y-3">
                {paginated.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-2xl border border-slate-200 p-4 space-y-2 bg-slate-50/50"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-900 truncate">{item.description}</p>
                        <p className="text-xs text-slate-500">{formatDateThai(item.transaction_date)}</p>
                      </div>
                      <p className="font-bold text-blue-700 tabular-nums shrink-0">
                        +{formatLAK(item.amount)}
                      </p>
                    </div>
                    {item.note && <p className="text-xs text-slate-600">{item.note}</p>}
                    <div className="flex items-center justify-between pt-1">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${
                          item.income_type === 'salary'
                            ? 'bg-blue-50 text-blue-700'
                            : item.income_type === 'extra'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {INCOME_TYPE_LABEL[item.income_type]}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleEdit(item)}
                          className="rounded-lg p-2 text-slate-500 hover:bg-blue-50 hover:text-blue-600"
                          aria-label="แก้ไข"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(item)}
                          className="rounded-lg p-2 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                          aria-label="ลบ"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop Table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="border-b border-slate-200 text-xs text-slate-500 uppercase">
                    <tr>
                      <th className="py-3 pr-3">วันที่</th>
                      <th className="py-3 px-3">รายละเอียด</th>
                      <th className="py-3 px-3">ประเภท</th>
                      <th className="py-3 px-3 text-right">จำนวนเงิน</th>
                      <th className="py-3 pl-3 text-right">จัดการ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {paginated.map((item) => (
                      <tr key={item.id} className="hover:bg-slate-50">
                        <td className="py-3 pr-3 whitespace-nowrap text-slate-600">
                          {formatDateThai(item.transaction_date)}
                        </td>
                        <td className="py-3 px-3">
                          <p className="font-medium text-slate-900">{item.description}</p>
                          {item.note && <p className="text-xs text-slate-500">{item.note}</p>}
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${
                              item.income_type === 'salary'
                                ? 'bg-blue-50 text-blue-700'
                                : item.income_type === 'extra'
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {INCOME_TYPE_LABEL[item.income_type]}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-right font-semibold text-blue-700 whitespace-nowrap tabular-nums">
                          +{formatLAK(item.amount)}
                        </td>
                        <td className="py-3 pl-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => handleEdit(item)}
                            className="p-1.5 text-slate-400 hover:text-blue-600"
                            title="แก้ไข"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(item)}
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
                totalItems={filtered.length}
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
        title="ยืนยันการลบรายการรายรับ"
        message={`คุณต้องการลบรายการ "${deleteTarget?.description ?? ''}" จำนวน ${formatLAK(deleteTarget?.amount ?? 0)} ใช่หรือไม่?`}
        loading={deleting}
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
