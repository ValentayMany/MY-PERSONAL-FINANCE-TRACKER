import { describe, expect, it } from 'vitest';
import {
  CANCELLED_MOM_ALLOCATION,
  DEBT_CONFIG,
  DEFAULT_EXPENSE_CATEGORIES,
  DEFAULT_MONTHLY_EXPENSE,
  DEFAULT_MONTHLY_INCOME,
  DEFAULT_MONTHLY_SURPLUS,
  generate15MonthPlanSeeds,
  SAVINGS_TARGETS,
} from '../constants/financialPlan';
import type {
  DebtAccount,
  DebtPayment,
  ExpenseCategory,
  ExpenseTransaction,
  IncomeTransaction,
  MonthlyPlan,
  SavingsAccount,
  SavingsTransaction,
} from '../types/finance';
import {
  buildMonthlyComparisons,
  calculateCategoryBudgets,
  calculateDebtSummary,
  calculateSavingsBalances,
  getMonthKeyFromDate,
} from '../utils/calculations';

const USER_ID = 'user-1';
const TS = '2026-10-01T00:00:00Z';

describe('financialPlan constants & 15-month seed', () => {
  it('has consistent base financial constants without cancelled Mom allocation', () => {
    expect(DEFAULT_MONTHLY_INCOME).toBe(7_500_000);
    expect(DEFAULT_MONTHLY_EXPENSE).toBe(3_850_000);
    expect(DEFAULT_MONTHLY_SURPLUS).toBe(3_650_000);
    expect(CANCELLED_MOM_ALLOCATION).toBe(1_000_000);

    const categorySum = DEFAULT_EXPENSE_CATEGORIES.reduce((sum, c) => sum + c.budget_amount, 0);
    expect(categorySum).toBe(DEFAULT_MONTHLY_EXPENSE);
  });

  it('generates 15 monthly plans from Oct 2026 to Dec 2027 with full debt payoff by Mar 2027', () => {
    const seeds = generate15MonthPlanSeeds();
    expect(seeds).toHaveLength(15);
    expect(seeds[0]).toMatchObject({ year: 2026, month: 10 });
    expect(seeds[14]).toMatchObject({ year: 2027, month: 12 });

    const totalPlannedDebt = seeds.reduce((sum, s) => sum + s.planned_debt_payment, 0);
    expect(totalPlannedDebt).toBe(DEBT_CONFIG.INITIAL_AMOUNT);

    // Oct 2026 - Feb 2027 = 1,250,000; Mar 2027 = 750,000; Apr 2027+ = 0
    expect(seeds[0].planned_debt_payment).toBe(1_250_000);
    expect(seeds[4].planned_debt_payment).toBe(1_250_000);
    expect(seeds[5]).toMatchObject({ year: 2027, month: 3, planned_debt_payment: 750_000 });
    expect(seeds[6]).toMatchObject({ year: 2027, month: 4, planned_debt_payment: 0 });

    // Each month keeps 1M unallocated and planned_savings = surplus - debt - unallocated
    for (const seed of seeds) {
      expect(seed.unallocated_amount).toBe(1_000_000);
      expect(seed.planned_savings).toBe(
        DEFAULT_MONTHLY_SURPLUS - seed.planned_debt_payment - CANCELLED_MOM_ALLOCATION
      );
    }

    expect(SAVINGS_TARGETS.EMERGENCY_FUND).toBe(4_500_000);
    expect(SAVINGS_TARGETS.NOV_2027_TOTAL).toBe(30_000_000);
    expect(SAVINGS_TARGETS.DEC_2027_TOTAL).toBe(32_750_000);
  });
});

describe('getMonthKeyFromDate', () => {
  it('extracts YYYY-MM from ISO date string', () => {
    expect(getMonthKeyFromDate('2026-10-15')).toBe('2026-10');
    expect(getMonthKeyFromDate('2027-03-01')).toBe('2027-03');
  });
});

describe('calculateCategoryBudgets', () => {
  const categories: ExpenseCategory[] = [
    { id: 'p-rent', user_id: USER_ID, name: 'ค่าที่พัก', parent_id: null, budget_amount: 600_000, is_active: true, created_at: TS },
    { id: 'c-rent', user_id: USER_ID, name: 'ค่าเช่าห้อง', parent_id: 'p-rent', budget_amount: 0, is_active: true, created_at: TS },
    { id: 'p-daily', user_id: USER_ID, name: 'ชีวิตประจำวัน', parent_id: null, budget_amount: 2_500_000, is_active: true, created_at: TS },
    { id: 'c-food', user_id: USER_ID, name: 'อาหาร', parent_id: 'p-daily', budget_amount: 0, is_active: true, created_at: TS },
    { id: 'p-personal', user_id: USER_ID, name: 'ส่วนตัว', parent_id: null, budget_amount: 750_000, is_active: true, created_at: TS },
    { id: 'p-inactive', user_id: USER_ID, name: 'ยกเลิก', parent_id: null, budget_amount: 1_000_000, is_active: false, created_at: TS },
  ];

  const expenses: ExpenseTransaction[] = [
    { id: 'e1', user_id: USER_ID, amount: 400_000, category_id: 'c-rent', description: 'ห้อง', transaction_date: '2026-10-05', note: '', created_at: TS, updated_at: TS },
    { id: 'e2', user_id: USER_ID, amount: 2_000_000, category_id: 'c-food', description: 'กิน', transaction_date: '2026-10-10', note: '', created_at: TS, updated_at: TS },
    { id: 'e3', user_id: USER_ID, amount: 800_000, category_id: 'p-personal', description: 'เที่ยว', transaction_date: '2026-10-12', note: '', created_at: TS, updated_at: TS },
    { id: 'e4', user_id: USER_ID, amount: 500_000, category_id: 'c-food', description: 'กิน พ.ย.', transaction_date: '2026-11-01', note: '', created_at: TS, updated_at: TS },
  ];

  it('classifies green (safe <80%), yellow (warning >=80% <=100%), and red (over >budget)', () => {
    const result = calculateCategoryBudgets(categories, expenses, '2026-10');
    expect(result).toHaveLength(3); // inactive excluded

    const rent = result.find((b) => b.category.id === 'p-rent')!;
    expect(rent.spent).toBe(400_000);
    expect(rent.remaining).toBe(200_000);
    expect(rent.percentage).toBe(67);
    expect(rent.status).toBe('safe');

    const daily = result.find((b) => b.category.id === 'p-daily')!;
    expect(daily.spent).toBe(2_000_000);
    expect(daily.remaining).toBe(500_000);
    expect(daily.percentage).toBe(80);
    expect(daily.status).toBe('warning');

    const personal = result.find((b) => b.category.id === 'p-personal')!;
    expect(personal.spent).toBe(800_000);
    expect(personal.remaining).toBe(-50_000);
    expect(personal.percentage).toBe(107);
    expect(personal.status).toBe('over');
  });

  it('aggregates across all months when ymKey is omitted and handles zero budget', () => {
    const zeroBudgetCats: ExpenseCategory[] = [
      { id: 'p-zero', user_id: USER_ID, name: 'Zero', parent_id: null, budget_amount: 0, is_active: true, created_at: TS },
    ];
    const zeroExp: ExpenseTransaction[] = [
      { id: 'ez', user_id: USER_ID, amount: 100, category_id: 'p-zero', description: 'x', transaction_date: '2026-10-01', note: '', created_at: TS, updated_at: TS },
    ];

    const zeroResult = calculateCategoryBudgets(zeroBudgetCats, zeroExp);
    expect(zeroResult[0]).toMatchObject({ spent: 100, percentage: 100, status: 'over' });

    const allResult = calculateCategoryBudgets(categories, expenses);
    const dailyAll = allResult.find((b) => b.category.id === 'p-daily')!;
    expect(dailyAll.spent).toBe(2_500_000);
    expect(dailyAll.percentage).toBe(100);
    expect(dailyAll.status).toBe('warning');
  });
});

describe('calculateDebtSummary', () => {
  it('computes remaining debt from actual payments (7M - 2x1.25M = 4.5M)', () => {
    const debts: DebtAccount[] = [
      { id: 'd1', user_id: USER_ID, debt_name: DEBT_CONFIG.NAME, initial_amount: 7_000_000, remaining_amount: 4_500_000, target_date: '2027-03-31', created_at: TS, updated_at: TS },
    ];
    const payments: DebtPayment[] = [
      { id: 'p1', user_id: USER_ID, debt_id: 'd1', amount: 1_250_000, payment_date: '2026-10-25', note: 'งวด 1', created_at: TS },
      { id: 'p2', user_id: USER_ID, debt_id: 'd1', amount: 1_250_000, payment_date: '2026-11-25', note: 'งวด 2', created_at: TS },
    ];

    const summary = calculateDebtSummary(debts, payments);
    expect(summary).toEqual({
      initialTotal: 7_000_000,
      paidTotal: 2_500_000,
      remainingTotal: 4_500_000,
      progressPercent: 36,
      paymentCount: 2,
    });
  });

  it('clamps remainingTotal at 0 and progressPercent at 100 when overpaid', () => {
    const debts: DebtAccount[] = [
      { id: 'd1', user_id: USER_ID, debt_name: 'Debt', initial_amount: 1_000_000, remaining_amount: 0, target_date: null, created_at: TS, updated_at: TS },
    ];
    const payments: DebtPayment[] = [
      { id: 'p1', user_id: USER_ID, debt_id: 'd1', amount: 1_200_000, payment_date: '2026-10-25', note: '', created_at: TS },
    ];

    const summary = calculateDebtSummary(debts, payments);
    expect(summary.remainingTotal).toBe(0);
    expect(summary.progressPercent).toBe(100);
  });
});

describe('calculateSavingsBalances', () => {
  const accounts: SavingsAccount[] = [
    { id: 'acc-gen', user_id: USER_ID, account_name: 'เงินออมทั่วไป', account_type: 'general', target_amount: 28_250_000, created_at: TS },
    { id: 'acc-emg', user_id: USER_ID, account_name: 'เงินฉุกเฉิน', account_type: 'emergency', target_amount: 4_500_000, created_at: TS },
  ];

  it('includes emergency fund inside totalSavings without double-counting and preserves total across internal transfers', () => {
    const transactions: SavingsTransaction[] = [
      { id: 's1', user_id: USER_ID, savings_account_id: 'acc-gen', transaction_type: 'deposit', amount: 5_000_000, transaction_date: '2026-10-25', note: 'ฝาก', created_at: TS },
      { id: 's2', user_id: USER_ID, savings_account_id: 'acc-gen', transaction_type: 'transfer_out', amount: 1_500_000, transaction_date: '2026-10-26', note: 'โอนไปฉุกเฉิน', created_at: TS },
      { id: 's3', user_id: USER_ID, savings_account_id: 'acc-emg', transaction_type: 'transfer_in', amount: 1_500_000, transaction_date: '2026-10-26', note: 'รับจากทั่วไป', created_at: TS },
      { id: 's4', user_id: USER_ID, savings_account_id: 'acc-gen', transaction_type: 'withdraw', amount: 500_000, transaction_date: '2026-10-28', note: 'ถอน', created_at: TS },
    ];

    const result = calculateSavingsBalances(accounts, transactions);
    expect(result.generalBalance).toBe(3_000_000);
    expect(result.emergencyBalance).toBe(1_500_000);
    expect(result.totalSavings).toBe(4_500_000);
    expect(result.balanceByAccountId.get('acc-gen')).toBe(3_000_000);
    expect(result.balanceByAccountId.get('acc-emg')).toBe(1_500_000);
  });
});

describe('buildMonthlyComparisons', () => {
  it('builds 15-month comparison with transfers netting to 0 and running debt/savings totals', () => {
    const seeds = generate15MonthPlanSeeds();
    const plans: MonthlyPlan[] = seeds.map((s, idx) => ({
      id: `plan-${idx}`,
      user_id: USER_ID,
      month: s.month,
      year: s.year,
      planned_income: s.planned_income,
      planned_expense: s.planned_expense,
      planned_debt_payment: s.planned_debt_payment,
      planned_savings: s.planned_savings,
      unallocated_amount: s.unallocated_amount,
      created_at: TS,
      updated_at: TS,
    }));
    // Reverse input order to verify chronological sorting
    const unsortedPlans = [...plans].reverse();

    const incomes: IncomeTransaction[] = [
      { id: 'i1', user_id: USER_ID, amount: 7_500_000, income_type: 'salary', description: 'เงินเดือน ต.ค.', transaction_date: '2026-10-25', note: '', created_at: TS, updated_at: TS },
      { id: 'i2', user_id: USER_ID, amount: 7_500_000, income_type: 'salary', description: 'เงินเดือน พ.ย.', transaction_date: '2026-11-25', note: '', created_at: TS, updated_at: TS },
    ];
    const expenses: ExpenseTransaction[] = [
      { id: 'e1', user_id: USER_ID, amount: 3_500_000, category_id: 'c1', description: 'ใช้จ่าย ต.ค.', transaction_date: '2026-10-15', note: '', created_at: TS, updated_at: TS },
    ];
    const debtPayments: DebtPayment[] = [
      { id: 'dp1', user_id: USER_ID, debt_id: 'd1', amount: 1_250_000, payment_date: '2026-10-26', note: '', created_at: TS },
      { id: 'dp2', user_id: USER_ID, debt_id: 'd1', amount: 1_250_000, payment_date: '2026-11-26', note: '', created_at: TS },
    ];
    const savingsTransactions: SavingsTransaction[] = [
      { id: 'st1', user_id: USER_ID, savings_account_id: 'acc-gen', transaction_type: 'deposit', amount: 1_400_000, transaction_date: '2026-10-27', note: '', created_at: TS },
      { id: 'st2', user_id: USER_ID, savings_account_id: 'acc-gen', transaction_type: 'transfer_out', amount: 500_000, transaction_date: '2026-10-28', note: '', created_at: TS },
      { id: 'st3', user_id: USER_ID, savings_account_id: 'acc-emg', transaction_type: 'transfer_in', amount: 500_000, transaction_date: '2026-10-28', note: '', created_at: TS },
      { id: 'st4', user_id: USER_ID, savings_account_id: 'acc-gen', transaction_type: 'deposit', amount: 1_600_000, transaction_date: '2026-11-27', note: '', created_at: TS },
      { id: 'st5', user_id: USER_ID, savings_account_id: 'acc-gen', transaction_type: 'withdraw', amount: 200_000, transaction_date: '2026-11-28', note: '', created_at: TS },
    ];

    const comparisons = buildMonthlyComparisons(
      unsortedPlans,
      incomes,
      expenses,
      debtPayments,
      savingsTransactions,
      DEBT_CONFIG.INITIAL_AMOUNT
    );

    expect(comparisons).toHaveLength(15);
    expect(comparisons[0].ymKey).toBe('2026-10');
    expect(comparisons[0].label).toBe('ต.ค. 2026');
    expect(comparisons[0].actualIncome).toBe(7_500_000);
    expect(comparisons[0].actualExpense).toBe(3_500_000);
    expect(comparisons[0].actualDebtPayment).toBe(1_250_000);
    // Transfers net to 0, so Oct net savings = 1,400,000
    expect(comparisons[0].actualSavingsNet).toBe(1_400_000);
    expect(comparisons[0].projectedDebtRemaining).toBe(5_750_000);
    expect(comparisons[0].cumulativeSavingsActual).toBe(1_400_000);

    expect(comparisons[1].ymKey).toBe('2026-11');
    expect(comparisons[1].actualSavingsNet).toBe(1_400_000); // 1.6M - 0.2M
    expect(comparisons[1].projectedDebtRemaining).toBe(4_500_000);
    expect(comparisons[1].cumulativeSavingsActual).toBe(2_800_000);
    expect(comparisons[1].cumulativeSavingsPlanned).toBe(2_800_000);

    expect(comparisons[14].ymKey).toBe('2027-12');
    expect(comparisons[14].label).toBe('ธ.ค. 2027');
  });
});
