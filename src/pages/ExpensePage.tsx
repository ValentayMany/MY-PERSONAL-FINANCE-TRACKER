import React, { useMemo, useState } from 'react';
import { Plus, Pencil, Trash2, Search, AlertTriangle } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { useFinanceData } from '../hooks/useFinanceData';
import { createExpense, deleteExpense, updateExpense } from '../services/financeService';
import type { ExpenseCategory, ExpenseTransaction } from '../types/finance';
import { calculateCategoryBudgets, getMonthKeyFromDate } from '../utils/calculations';
import { formatDateThai, formatLAK, getTodayISO, parsePositiveInt } from '../utils/format';
import { ConfirmModal } from '../components/ConfirmModal';
import { PageError } from '../components/PageState';
import { Pagination } from '../components/Pagination';

export const ExpensePage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const { data, loading, error, refresh } = useFinanceData();

  const parentCategories = useMemo(() => {
    const seen = new Set<string>();
    return data.categories.filter((c) => {
      if (c.parent_id || !c.is_active) return false;
      const key = c.name.trim();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [data.categories]);

  const categoryById = useMemo(() => {
    const map = new Map<string, ExpenseCategory>();
    data.categories.forEach((c) => map.set(c.id, c));
    return map;
  }, [data.categories]);

  const [editing, setEditing] = useState<ExpenseTransaction | null>(null);
  const [selectedParentId, setSelectedParentId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [transactionDate, setTransactionDate] = useState(getTodayISO());
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [search, setSearch] = useState('');
  const [filterCategoryId, setFilterCategoryId] = useState('all');
  const [filterMonth, setFilterMonth] = useState(getTodayISO().slice(0, 7));
  const [deleteTarget, setDeleteTarget] = useState<ExpenseTransaction | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);

  const effectiveParentId = selectedParentId || parentCategories[0]?.id || '';
  const subCategories = useMemo(
    () => data.categories.filter((c) => c.parent_id === effectiveParentId && c.is_active),
    [data.categories, effectiveParentId]
  );
  const effectiveCategoryId =
    categoryId && (subCategories.some((s) => s.id === categoryId) || categoryId === effectiveParentId)
      ? categoryId
      : subCategories[0]?.id || effectiveParentId;

  const budgetStatuses = useMemo(
    () => calculateCategoryBudgets(data.categories, data.expenses, filterMonth || undefined),
    [data.categories, data.expenses, filterMonth]
  );

  const resetForm = () => {
    setEditing(null);
    setAmount('');
    setDescription('');
    setTransactionDate(getTodayISO());
    setNote('');
  };

  const handleEdit = (item: ExpenseTransaction) => {
    const cat = categoryById.get(item.category_id);
    const parentId = cat?.parent_id ?? cat?.id ?? '';
    setEditing(item);
    setSelectedParentId(parentId);
    setCategoryId(item.category_id);
    setAmount(String(item.amount));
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
    if (!effectiveCategoryId) {
      showToast('กรุณาเลือกหมวดหมู่รายจ่าย', 'error');
      return;
    }

    // Check over-budget warning (still allow saving)
    const txMonth = getMonthKeyFromDate(transactionDate);
    const monthBudgets = calculateCategoryBudgets(data.categories, data.expenses, txMonth);
    const targetCat = categoryById.get(effectiveCategoryId);
    const parentId = targetCat?.parent_id ?? targetCat?.id;
    const parentBudget = monthBudgets.find((b) => b.category.id === parentId);
    const editingCat = editing ? categoryById.get(editing.category_id) : undefined;
    const editingParentId = editingCat?.parent_id ?? editingCat?.id;
    const isSameBucket =
      Boolean(editing) &&
      getMonthKeyFromDate(editing!.transaction_date) === txMonth &&
      editingParentId === parentId;
    const previousAmount = isSameBucket ? Number(editing!.amount) : 0;
    const projectedSpent = (parentBudget?.spent ?? 0) - previousAmount + numAmount;
    const isOverBudget = parentBudget ? projectedSpent > parentBudget.budget : false;

    setSubmitting(true);
    try {
      if (editing) {
        await updateExpense(editing.id, user.id, {
          amount: numAmount,
          category_id: effectiveCategoryId,
          description,
          transaction_date: transactionDate,
          note,
        });
        showToast(
          isOverBudget
            ? 'แก้ไขรายจ่ายแล้ว (แจ้งเตือน: หมวดหมู่นี้ใช้จ่ายเกินงบประมาณแล้ว)'
            : 'แก้ไขรายการรายจ่ายเรียบร้อยแล้ว',
          isOverBudget ? 'warning' : 'success'
        );
      } else {
        await createExpense(user.id, {
          amount: numAmount,
          category_id: effectiveCategoryId,
          description,
          transaction_date: transactionDate,
          note,
        });
        showToast(
          isOverBudget
            ? 'บันทึกรายจ่ายแล้ว (แจ้งเตือน: หมวดหมู่นี้ใช้จ่ายเกินงบประมาณแล้ว)'
            : 'บันทึกรายจ่ายเรียบร้อยแล้ว',
          isOverBudget ? 'warning' : 'success'
        );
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
      await deleteExpense(deleteTarget.id, user.id);
      showToast('ลบรายการรายจ่ายเรียบร้อยแล้ว');
      setDeleteTarget(null);
      await refresh();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'ไม่สามารถลบรายการได้', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const filtered = useMemo(() => {
    return data.expenses.filter((item) => {
      if (filterMonth && getMonthKeyFromDate(item.transaction_date) !== filterMonth) return false;
      if (filterCategoryId !== 'all') {
        const selectedParentName = categoryById.get(filterCategoryId)?.name.trim();
        const cat = categoryById.get(item.category_id);
        const parentId = cat?.parent_id ?? cat?.id;
        const itemParentName = parentId ? categoryById.get(parentId)?.name.trim() : undefined;
        if (
          parentId !== filterCategoryId &&
          item.category_id !== filterCategoryId &&
          (!selectedParentName || itemParentName !== selectedParentName)
        ) {
          return false;
        }
      }
      if (search.trim()) {
        const q = search.toLowerCase();
        const catName = categoryById.get(item.category_id)?.name.toLowerCase() ?? '';
        if (
          !item.description.toLowerCase().includes(q) &&
          !(item.note ?? '').toLowerCase().includes(q) &&
          !catName.includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [data.expenses, filterMonth, filterCategoryId, search, categoryById]);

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
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">จัดการรายจ่าย & งบประมาณ (Expenses)</h1>
          <p className="text-sm text-slate-500">
            งบประมาณรวม 3,850,000 กีบ/เดือน (ยกเลิกหมวดให้แม่ 1,000,000 กีบแล้ว)
          </p>
        </div>
        <div className="flex items-center gap-2">
          <label className="text-sm text-slate-600">เดือน:</label>
          <input
            type="month"
            value={filterMonth}
            onChange={(e) => setFilterMonth(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
          />
        </div>
      </div>

      {/* Budget Monitoring Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {budgetStatuses.map((b) => {
          const barColor =
            b.status === 'over'
              ? 'bg-rose-600'
              : b.status === 'warning'
              ? 'bg-amber-500'
              : 'bg-emerald-500';
          const badgeStyle =
            b.status === 'over'
              ? 'bg-rose-50 text-rose-700 border-rose-200'
              : b.status === 'warning'
              ? 'bg-amber-50 text-amber-700 border-amber-200'
              : 'bg-emerald-50 text-emerald-700 border-emerald-200';
          const statusLabel =
            b.status === 'over' ? 'เกินงบ' : b.status === 'warning' ? 'ใกล้เต็มงบ' : 'ยังอยู่ในงบ';

          return (
            <div key={b.category.id} className="rounded-2xl bg-white border border-slate-200 p-5 shadow-xs">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-semibold text-slate-900 truncate">{b.category.name}</h3>
                <span className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${badgeStyle}`}>
                  {statusLabel} ({b.percentage}%)
                </span>
              </div>
              <div className="mt-3 h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${barColor}`}
                  style={{ width: `${Math.min(100, b.percentage)}%` }}
                />
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-slate-600">
                <div>
                  ใช้ไป: <strong className="text-slate-900">{formatLAK(b.spent)}</strong>
                </div>
                <div className="text-right">
                  งบ: <strong className="text-slate-900">{formatLAK(b.budget)}</strong>
                </div>
                <div className="col-span-2">
                  คงเหลือ:{' '}
                  <strong className={b.remaining < 0 ? 'text-rose-600' : 'text-emerald-700'}>
                    {formatLAK(b.remaining)}
                  </strong>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Form */}
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl bg-white border border-slate-200 p-5 shadow-xs space-y-4 h-fit"
        >
          <h2 className="text-base font-semibold text-slate-900">
            {editing ? 'แก้ไขรายการรายจ่าย' : 'บันทึกรายจ่ายใหม่'}
          </h2>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">หมวดหมู่หลัก</label>
            <select
              value={effectiveParentId}
              onChange={(e) => {
                setSelectedParentId(e.target.value);
                setCategoryId('');
              }}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-blue-500 focus:outline-none"
            >
              {parentCategories.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          {subCategories.length > 0 && (
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">หมวดหมู่ย่อย</label>
              <select
                value={effectiveCategoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-blue-500 focus:outline-none"
              >
                {subCategories.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-medium text-slate-600">จำนวนเงิน (กีบ)</label>
              {parsePositiveInt(amount) > 0 && (
                <span className="text-xs font-semibold text-rose-700 tabular-nums">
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
              placeholder="เช่น 150000"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-blue-500 focus:outline-none"
            />
            <div className="mt-2 flex flex-wrap gap-1.5">
              {[20_000, 50_000, 100_000, 200_000, 500_000].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setAmount(String(preset))}
                  className="rounded-lg bg-slate-100 hover:bg-rose-50 hover:text-rose-700 px-2.5 py-1 text-[11px] font-medium text-slate-600 transition-colors"
                >
                  {(preset / 1_000).toLocaleString()}k
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">วันที่ใช้จ่าย</label>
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
              placeholder="เช่น ค่าอาหารกลางวัน"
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

          {budgetStatuses.some((b) => b.status === 'over') && (
            <div className="flex items-start gap-2 rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-800">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
              <span>มีหมวดหมู่ที่เกินงบประมาณในเดือนนี้ ระบบยังอนุญาตให้บันทึกได้ตามปกติ</span>
            </div>
          )}

          <div className="flex gap-2">
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 flex items-center justify-center gap-2 rounded-xl bg-rose-600 py-2.5 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
            >
              <Plus className="w-4 h-4" />
              {submitting ? 'กำลังบันทึก...' : editing ? 'บันทึกการแก้ไข' : 'เพิ่มรายจ่าย'}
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
                placeholder="ค้นหารายจ่ายหรือหมวดหมู่..."
                className="w-full rounded-xl border border-slate-200 pl-9 pr-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              />
            </div>
            <select
              value={filterCategoryId}
              onChange={(e) => {
                setFilterCategoryId(e.target.value);
                setPage(1);
              }}
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            >
              <option value="all">ทุกหมวดหมู่</option>
              {parentCategories.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          {loading ? (
            <p className="py-10 text-center text-sm text-slate-500">กำลังโหลดข้อมูล...</p>
          ) : filtered.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-400">
              ยังไม่มีรายการรายจ่ายในเดือนที่เลือก
            </div>
          ) : (
            <>
              {/* Mobile Cards */}
              <div className="md:hidden space-y-3">
                {paginated.map((item) => {
                  const cat = categoryById.get(item.category_id);
                  const parent = cat?.parent_id ? categoryById.get(cat.parent_id) : null;
                  return (
                    <div
                      key={item.id}
                      className="rounded-2xl border border-slate-200 p-4 space-y-2 bg-slate-50/50"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-900 truncate">{item.description}</p>
                          <p className="text-xs text-slate-500">{formatDateThai(item.transaction_date)}</p>
                        </div>
                        <p className="font-bold text-rose-700 tabular-nums shrink-0">
                          -{formatLAK(item.amount)}
                        </p>
                      </div>
                      {item.note && <p className="text-xs text-slate-600">{item.note}</p>}
                      <div className="flex items-center justify-between gap-2 pt-1">
                        <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-700 truncate">
                          {parent ? `${parent.name} • ${cat?.name}` : cat?.name ?? '-'}
                        </span>
                        <div className="flex items-center gap-1 shrink-0">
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
                  );
                })}
              </div>

              {/* Desktop Table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="border-b border-slate-200 text-xs text-slate-500 uppercase">
                    <tr>
                      <th className="py-3 pr-3">วันที่</th>
                      <th className="py-3 px-3">รายละเอียด</th>
                      <th className="py-3 px-3">หมวดหมู่</th>
                      <th className="py-3 px-3 text-right">จำนวนเงิน</th>
                      <th className="py-3 pl-3 text-right">จัดการ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {paginated.map((item) => {
                      const cat = categoryById.get(item.category_id);
                      const parent = cat?.parent_id ? categoryById.get(cat.parent_id) : null;
                      return (
                        <tr key={item.id} className="hover:bg-slate-50">
                          <td className="py-3 pr-3 whitespace-nowrap text-slate-600">
                            {formatDateThai(item.transaction_date)}
                          </td>
                          <td className="py-3 px-3">
                            <p className="font-medium text-slate-900">{item.description}</p>
                            {item.note && <p className="text-xs text-slate-500">{item.note}</p>}
                          </td>
                          <td className="py-3 px-3">
                            <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                              {parent ? `${parent.name} • ${cat?.name}` : cat?.name ?? '-'}
                            </span>
                          </td>
                          <td className="py-3 px-3 text-right font-semibold text-rose-700 whitespace-nowrap tabular-nums">
                            -{formatLAK(item.amount)}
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
                      );
                    })}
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
        title="ยืนยันการลบรายการรายจ่าย"
        message={`คุณต้องการลบรายการ "${deleteTarget?.description ?? ''}" จำนวน ${formatLAK(deleteTarget?.amount ?? 0)} ใช่หรือไม่?`}
        loading={deleting}
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
