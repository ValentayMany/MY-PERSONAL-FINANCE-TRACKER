import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  TrendingUp,
  TrendingDown,
  Wallet,
  CreditCard,
  PiggyBank,
  ShieldAlert,
  Coins,
  Scale,
  Plus,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
  AreaChart,
  Area,
} from 'recharts';
import { StatCard } from '../components/StatCard';
import { PageError, PageLoader } from '../components/PageState';
import { useFinanceData } from '../hooks/useFinanceData';
import {
  buildMonthlyComparisons,
  calculateCategoryBudgets,
  calculateDebtSummary,
  calculateSavingsBalances,
  getMonthKeyFromDate,
} from '../utils/calculations';
import { formatLAK, formatShortMonthYear, getYearMonthKey } from '../utils/format';
import { CANCELLED_MOM_ALLOCATION, DEFAULT_MONTHLY_EXPENSE } from '../constants/financialPlan';

const PIE_COLORS = ['#2563eb', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6'];

export const DashboardPage: React.FC = () => {
  const { data, loading, error, refresh } = useFinanceData();
  const [selectedYm, setSelectedYm] = useState<string>(() => {
    const now = new Date();
    return getYearMonthKey(
      now.getFullYear() >= 2026 && now.getFullYear() <= 2027 ? now.getFullYear() : 2026,
      now.getFullYear() >= 2026 && now.getFullYear() <= 2027 ? now.getMonth() + 1 : 12
    );
  });

  const debtSummary = useMemo(
    () => calculateDebtSummary(data.debts, data.debtPayments),
    [data.debts, data.debtPayments]
  );

  const savingsSummary = useMemo(
    () => calculateSavingsBalances(data.savingsAccounts, data.savingsTransactions),
    [data.savingsAccounts, data.savingsTransactions]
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

  const currentComp = useMemo(
    () => comparisons.find((c) => c.ymKey === selectedYm) ?? comparisons[0],
    [comparisons, selectedYm]
  );

  const budgetStatuses = useMemo(
    () => calculateCategoryBudgets(data.categories, data.expenses, selectedYm),
    [data.categories, data.expenses, selectedYm]
  );

  const monthIncome = useMemo(
    () =>
      data.incomes
        .filter((i) => getMonthKeyFromDate(i.transaction_date) === selectedYm)
        .reduce((s, i) => s + Number(i.amount), 0),
    [data.incomes, selectedYm]
  );

  const monthExpense = useMemo(
    () =>
      data.expenses
        .filter((e) => getMonthKeyFromDate(e.transaction_date) === selectedYm)
        .reduce((s, e) => s + Number(e.amount), 0),
    [data.expenses, selectedYm]
  );

  const monthDebtPaid = useMemo(
    () =>
      data.debtPayments
        .filter((p) => getMonthKeyFromDate(p.payment_date) === selectedYm)
        .reduce((s, p) => s + Number(p.amount), 0),
    [data.debtPayments, selectedYm]
  );

  const totalBudget = currentComp ? Number(currentComp.plan.planned_expense) : DEFAULT_MONTHLY_EXPENSE;
  const remainingBudget = totalBudget - monthExpense;
  const budgetPct = totalBudget > 0 ? Math.min(100, Math.round((monthExpense / totalBudget) * 100)) : 0;
  const unallocated = currentComp ? Number(currentComp.plan.unallocated_amount) : CANCELLED_MOM_ALLOCATION;
  const actualNetCashflow = monthIncome - monthExpense - monthDebtPaid;

  const pieData = budgetStatuses
    .map((b) => ({ name: b.category.name, value: b.spent }))
    .filter((item) => item.value > 0);

  const planVsActualChartData = currentComp
    ? [
        {
          metric: 'รายรับ',
          ตามแผน: Number(currentComp.plan.planned_income),
          เกิดขึ้นจริง: currentComp.actualIncome,
        },
        {
          metric: 'รายจ่าย',
          ตามแผน: Number(currentComp.plan.planned_expense),
          เกิดขึ้นจริง: currentComp.actualExpense,
        },
        {
          metric: 'จ่ายหนี้',
          ตามแผน: Number(currentComp.plan.planned_debt_payment),
          เกิดขึ้นจริง: currentComp.actualDebtPayment,
        },
        {
          metric: 'เงินออมสุทธิ',
          ตามแผน: Number(currentComp.plan.planned_savings),
          เกิดขึ้นจริง: currentComp.actualSavingsNet,
        },
      ]
    : [];

  if (loading) {
    return <PageLoader label="กำลังโหลดภาพรวมทางการเงิน..." />;
  }

  if (error) {
    return <PageError message={error} onRetry={() => void refresh()} />;
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">ภาพรวมทางการเงิน (Dashboard)</h1>
          <p className="text-sm text-slate-500">
            ข้อมูลจริงจาก Supabase • แผนการเงิน 2026–2027 (ยกเลิกหมวดให้แม่แล้ว)
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="dashboard-month-select" className="text-sm font-medium text-slate-600">
            เดือนที่ดู:
          </label>
          <select
            id="dashboard-month-select"
            value={selectedYm}
            onChange={(e) => setSelectedYm(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-800 shadow-xs focus:border-blue-500 focus:outline-none"
          >
            {comparisons.map((c) => (
              <option key={c.ymKey} value={c.ymKey}>
                {formatShortMonthYear(c.plan.year, c.plan.month)}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Hero Summary Banner + Quick Actions */}
      <div className="rounded-3xl bg-gradient-to-br from-slate-900 via-slate-800 to-blue-950 text-white p-5 sm:p-6 shadow-md">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
          <div className="space-y-2">
            <span className="inline-flex items-center rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-blue-100">
              สรุปกระแสเงินสด • {currentComp?.label ?? selectedYm}
            </span>
            <p className="text-3xl sm:text-4xl font-bold tracking-tight tabular-nums">
              {formatLAK(actualNetCashflow)}
            </p>
            <p className="text-xs sm:text-sm text-slate-300">
              เงินคงเหลือจริง = รายรับ ({formatLAK(monthIncome)}) − รายจ่าย ({formatLAK(monthExpense)}) − จ่ายหนี้ ({formatLAK(monthDebtPaid)})
            </p>
          </div>

          <div className="w-full lg:w-80 rounded-2xl bg-white/10 backdrop-blur-xs p-4 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-200">ใช้งบรายจ่ายเดือนนี้</span>
              <span className="font-semibold">{budgetPct}%</span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-white/20 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${
                  monthExpense > totalBudget
                    ? 'bg-rose-400'
                    : budgetPct >= 80
                    ? 'bg-amber-400'
                    : 'bg-emerald-400'
                }`}
                style={{ width: `${budgetPct}%` }}
              />
            </div>
            <p className="text-[11px] text-slate-300">
              ใช้ไป {formatLAK(monthExpense)} / งบ {formatLAK(totalBudget)}
            </p>
          </div>
        </div>

        {/* Quick Actions */}
        <div className="mt-5 pt-4 border-t border-white/10 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <Link
            to="/income"
            className="flex items-center justify-center gap-1.5 rounded-xl bg-blue-500/20 hover:bg-blue-500/30 border border-blue-400/30 px-3 py-2.5 text-xs sm:text-sm font-medium text-blue-100 transition-colors"
          >
            <Plus className="w-4 h-4" />
            บันทึกรายรับ
          </Link>
          <Link
            to="/expenses"
            className="flex items-center justify-center gap-1.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/30 px-3 py-2.5 text-xs sm:text-sm font-medium text-rose-100 transition-colors"
          >
            <Plus className="w-4 h-4" />
            บันทึกรายจ่าย
          </Link>
          <Link
            to="/debt"
            className="flex items-center justify-center gap-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/30 px-3 py-2.5 text-xs sm:text-sm font-medium text-amber-100 transition-colors"
          >
            <CreditCard className="w-4 h-4" />
            จ่ายหนี้สิน
          </Link>
          <Link
            to="/savings"
            className="flex items-center justify-center gap-1.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/30 px-3 py-2.5 text-xs sm:text-sm font-medium text-emerald-100 transition-colors"
          >
            <PiggyBank className="w-4 h-4" />
            ฝากเงินออม
          </Link>
        </div>
      </div>

      {/* 8 Summary Cards */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
        <StatCard
          title="รายได้เดือนปัจจุบัน"
          value={formatLAK(monthIncome)}
          subtitle={`แผน: ${formatLAK(currentComp?.plan.planned_income ?? 7_500_000)}`}
          icon={TrendingUp}
          tone="blue"
        />
        <StatCard
          title="รายจ่ายเดือนปัจจุบัน"
          value={formatLAK(monthExpense)}
          subtitle={`งบ: ${formatLAK(totalBudget)}`}
          icon={TrendingDown}
          tone="red"
        />
        <StatCard
          title="งบประมาณคงเหลือ"
          value={formatLAK(remainingBudget)}
          subtitle={remainingBudget >= 0 ? 'ยังอยู่ในงบประมาณ' : 'ใช้จ่ายเกินงบประมาณ'}
          icon={Wallet}
          tone={remainingBudget >= 0 ? 'green' : 'red'}
        />
        <StatCard
          title="เงินที่ยังไม่ได้จัดสรร"
          value={formatLAK(unallocated)}
          subtitle="ส่วนที่เหลือจากการยกเลิกหมวดให้แม่"
          icon={Scale}
          tone="amber"
        />
        <StatCard
          title="ยอดหนี้คงเหลือ"
          value={formatLAK(debtSummary.remainingTotal)}
          subtitle={`ชำระแล้ว ${formatLAK(debtSummary.paidTotal)} (${debtSummary.paymentCount} ครั้ง)`}
          icon={CreditCard}
          tone="red"
        />
        <StatCard
          title="ยอดเงินเก็บสะสมรวม"
          value={formatLAK(savingsSummary.totalSavings)}
          subtitle="รวมเงินเก็บทั่วไป + เงินฉุกเฉิน"
          icon={PiggyBank}
          tone="green"
        />
        <StatCard
          title="เงินฉุกเฉิน"
          value={formatLAK(savingsSummary.emergencyBalance)}
          subtitle="เป้าหมาย 4,500,000 กีบ (นับรวมในยอดรวม)"
          icon={ShieldAlert}
          tone="green"
        />
        <StatCard
          title="เงินคงเหลือจริง (เดือนนี้)"
          value={formatLAK(actualNetCashflow)}
          subtitle="รายรับจริง - รายจ่ายจริง - จ่ายหนี้จริง"
          icon={Coins}
          tone={actualNetCashflow >= 0 ? 'blue' : 'red'}
        />
      </div>

      {/* Charts Row 1 */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 min-w-0 rounded-2xl bg-white border border-slate-200 p-5 shadow-xs">
          <h2 className="text-base font-semibold text-slate-900 mb-4">
            รายรับเทียบรายจ่ายรายเดือน (ต.ค. 2026 – ธ.ค. 2027)
          </h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={comparisons}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                <YAxis tickFormatter={(v) => `${(v / 1_000_000).toFixed(1)}M`} tick={{ fontSize: 11 }} />
                <Tooltip formatter={(val: unknown) => formatLAK(Number(val))} />
                <Legend />
                <Bar dataKey="actualIncome" name="รายรับจริง" fill="#2563eb" radius={[4, 4, 0, 0]} />
                <Bar dataKey="actualExpense" name="รายจ่ายจริง" fill="#e11d48" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="min-w-0 rounded-2xl bg-white border border-slate-200 p-5 shadow-xs">
          <h2 className="text-base font-semibold text-slate-900 mb-4">
            รายจ่ายแยกหมวดหมู่ ({currentComp?.label ?? selectedYm})
          </h2>
          {pieData.length === 0 ? (
            <div className="h-72 flex items-center justify-center text-sm text-slate-400">
              ยังไม่มีรายการรายจ่ายในเดือนนี้
            </div>
          ) : (
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={55}
                    outerRadius={88}
                    paddingAngle={3}
                  >
                    {pieData.map((_entry, idx) => (
                      <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(val: unknown) => formatLAK(Number(val))} />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Charts Row 2 */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="min-w-0 rounded-2xl bg-white border border-slate-200 p-5 shadow-xs">
          <h2 className="text-base font-semibold text-slate-900 mb-4">เงินออมสะสม (แผน vs จริง)</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={comparisons}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                <YAxis tickFormatter={(v) => `${(v / 1_000_000).toFixed(0)}M`} tick={{ fontSize: 11 }} />
                <Tooltip formatter={(val: unknown) => formatLAK(Number(val))} />
                <Legend />
                <Area
                  type="monotone"
                  dataKey="cumulativeSavingsPlanned"
                  name="เป้าหมายสะสม"
                  stroke="#94a3b8"
                  fill="#f1f5f9"
                />
                <Area
                  type="monotone"
                  dataKey="cumulativeSavingsActual"
                  name="ออมสะสมจริง"
                  stroke="#10b981"
                  fill="#d1fae5"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="min-w-0 rounded-2xl bg-white border border-slate-200 p-5 shadow-xs">
          <h2 className="text-base font-semibold text-slate-900 mb-4">แนวโน้มหนี้คงเหลือ</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={comparisons}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                <YAxis tickFormatter={(v) => `${(v / 1_000_000).toFixed(1)}M`} tick={{ fontSize: 11 }} />
                <Tooltip formatter={(val: unknown) => formatLAK(Number(val))} />
                <Legend />
                <Line
                  type="monotone"
                  dataKey="projectedDebtRemaining"
                  name="หนี้คงเหลือ"
                  stroke="#e11d48"
                  strokeWidth={2.5}
                  dot={{ r: 3 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="min-w-0 rounded-2xl bg-white border border-slate-200 p-5 shadow-xs">
          <h2 className="text-base font-semibold text-slate-900 mb-4">
            เปรียบเทียบแผนกับผลจริง ({currentComp?.label ?? selectedYm})
          </h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={planVsActualChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="metric" tick={{ fontSize: 11 }} />
                <YAxis tickFormatter={(v) => `${(v / 1_000_000).toFixed(1)}M`} tick={{ fontSize: 11 }} />
                <Tooltip formatter={(val: unknown) => formatLAK(Number(val))} />
                <Legend />
                <Bar dataKey="ตามแผน" fill="#94a3b8" radius={[4, 4, 0, 0]} />
                <Bar dataKey="เกิดขึ้นจริง" fill="#2563eb" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
};
