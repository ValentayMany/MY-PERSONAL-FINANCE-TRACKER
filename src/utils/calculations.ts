import * as XLSX from 'xlsx';
import type {
  BudgetStatus,
  DebtAccount,
  DebtPayment,
  ExpenseCategory,
  ExpenseTransaction,
  IncomeTransaction,
  MonthlyComparison,
  MonthlyPlan,
  SavingsAccount,
  SavingsTransaction,
} from '../types/finance';
import { formatShortMonthYear, getYearMonthKey } from './format';

export function getMonthKeyFromDate(isoDate: string): string {
  return isoDate.slice(0, 7); // YYYY-MM
}

export function calculateCategoryBudgets(
  categories: ExpenseCategory[],
  expenses: ExpenseTransaction[],
  ymKey?: string
): BudgetStatus[] {
  const parentCategories = categories.filter((c) => !c.parent_id && c.is_active);
  const childToParent = new Map<string, string>();
  const parentNameById = new Map<string, string>();

  categories.forEach((c) => {
    if (c.parent_id) {
      childToParent.set(c.id, c.parent_id);
    } else {
      childToParent.set(c.id, c.id);
      parentNameById.set(c.id, c.name.trim());
    }
  });

  // Deduplicate parent categories with identical names (e.g. from concurrent initial seeding)
  const canonicalParents: ExpenseCategory[] = [];
  const seenNames = new Map<string, ExpenseCategory>();
  for (const cat of parentCategories) {
    const key = cat.name.trim();
    if (!seenNames.has(key)) {
      seenNames.set(key, cat);
      canonicalParents.push(cat);
    }
  }

  const filteredExpenses = ymKey
    ? expenses.filter((e) => getMonthKeyFromDate(e.transaction_date) === ymKey)
    : expenses;

  const spentByParentName = new Map<string, number>();
  for (const exp of filteredExpenses) {
    const parentId = childToParent.get(exp.category_id) ?? exp.category_id;
    const nameKey = parentNameById.get(parentId) ?? parentId;
    spentByParentName.set(nameKey, (spentByParentName.get(nameKey) ?? 0) + Number(exp.amount));
  }

  return canonicalParents.map((cat) => {
    const spent = spentByParentName.get(cat.name.trim()) ?? 0;
    const budget = Number(cat.budget_amount);
    const remaining = budget - spent;
    const percentage = budget > 0 ? Math.round((spent / budget) * 100) : spent > 0 ? 100 : 0;

    let status: 'safe' | 'warning' | 'over' = 'safe';
    if (spent > budget) {
      status = 'over';
    } else if (percentage >= 80) {
      status = 'warning';
    }

    return {
      category: cat,
      spent,
      budget,
      remaining,
      percentage,
      status,
    };
  });
}

export function calculateDebtSummary(debts: DebtAccount[], payments: DebtPayment[]) {
  const seen = new Set<string>();
  const uniqueDebts = debts.filter((d) => {
    const key = `${d.debt_name.trim()}::${d.initial_amount}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  const initialTotal = uniqueDebts.reduce((sum, d) => sum + Number(d.initial_amount), 0);
  const paidTotal = payments.reduce((sum, p) => sum + Number(p.amount), 0);
  const remainingTotal = Math.max(0, initialTotal - paidTotal);
  const progressPercent = initialTotal > 0 ? Math.min(100, Math.round((paidTotal / initialTotal) * 100)) : 0;

  return {
    initialTotal,
    paidTotal,
    remainingTotal,
    progressPercent,
    paymentCount: payments.length,
  };
}

export function calculateSavingsBalances(
  accounts: SavingsAccount[],
  transactions: SavingsTransaction[]
) {
  const balanceByAccountId = new Map<string, number>();
  accounts.forEach((a) => balanceByAccountId.set(a.id, 0));

  for (const tx of transactions) {
    const prev = balanceByAccountId.get(tx.savings_account_id) ?? 0;
    const amt = Number(tx.amount);
    if (tx.transaction_type === 'deposit' || tx.transaction_type === 'transfer_in') {
      balanceByAccountId.set(tx.savings_account_id, prev + amt);
    } else {
      balanceByAccountId.set(tx.savings_account_id, prev - amt);
    }
  }

  let generalBalance = 0;
  let emergencyBalance = 0;

  for (const acc of accounts) {
    const bal = balanceByAccountId.get(acc.id) ?? 0;
    if (acc.account_type === 'emergency') {
      emergencyBalance += bal;
    } else {
      generalBalance += bal;
    }
  }

  // เงินฉุกเฉินนับรวมอยู่ในเงินเก็บทั้งหมด ไม่ใช่เงินเพิ่มเติม
  const totalSavings = generalBalance + emergencyBalance;

  return {
    balanceByAccountId,
    generalBalance,
    emergencyBalance,
    totalSavings,
  };
}

export function buildMonthlyComparisons(
  plans: MonthlyPlan[],
  incomes: IncomeTransaction[],
  expenses: ExpenseTransaction[],
  debtPayments: DebtPayment[],
  savingsTransactions: SavingsTransaction[],
  initialDebtAmount: number
): MonthlyComparison[] {
  const sorted = [...plans].sort((a, b) => (a.year !== b.year ? a.year - b.year : a.month - b.month));

  let cumulativePlanned = 0;
  let cumulativeActual = 0;
  let runningDebtRemaining = initialDebtAmount;

  return sorted.map((plan) => {
    const ymKey = getYearMonthKey(plan.year, plan.month);

    const actualIncome = incomes
      .filter((i) => getMonthKeyFromDate(i.transaction_date) === ymKey)
      .reduce((sum, i) => sum + Number(i.amount), 0);

    const actualExpense = expenses
      .filter((e) => getMonthKeyFromDate(e.transaction_date) === ymKey)
      .reduce((sum, e) => sum + Number(e.amount), 0);

    const actualDebtPayment = debtPayments
      .filter((p) => getMonthKeyFromDate(p.payment_date) === ymKey)
      .reduce((sum, p) => sum + Number(p.amount), 0);

    // Transfers between general and emergency net to 0
    const actualSavingsNet = savingsTransactions
      .filter((s) => getMonthKeyFromDate(s.transaction_date) === ymKey)
      .reduce((sum, s) => {
        if (s.transaction_type === 'deposit') return sum + Number(s.amount);
        if (s.transaction_type === 'withdraw') return sum - Number(s.amount);
        return sum;
      }, 0);

    cumulativePlanned += Number(plan.planned_savings);
    cumulativeActual += actualSavingsNet;
    runningDebtRemaining = Math.max(0, runningDebtRemaining - actualDebtPayment);

    return {
      plan,
      label: formatShortMonthYear(plan.year, plan.month),
      ymKey,
      actualIncome,
      actualExpense,
      actualDebtPayment,
      actualSavingsNet,
      projectedDebtRemaining: runningDebtRemaining,
      cumulativeSavingsActual: cumulativeActual,
      cumulativeSavingsPlanned: cumulativePlanned,
    };
  });
}

function sanitizeCSVCell(value: string | number | undefined): string {
  const raw = String(value ?? '');
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function exportRowsToCSV(filename: string, rows: Record<string, string | number>[]): void {
  if (rows.length === 0) return;
  const headers = Object.keys(rows[0]);
  const csvLines = [
    headers.map((h) => sanitizeCSVCell(h)).join(','),
    ...rows.map((row) => headers.map((h) => sanitizeCSVCell(row[h])).join(',')),
  ];
  const blob = new Blob(['\uFEFF' + csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportRowsToExcel(filename: string, sheetName: string, rows: Record<string, string | number>[]): void {
  if (rows.length === 0) return;
  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);
  XLSX.writeFile(workbook, filename);
}
