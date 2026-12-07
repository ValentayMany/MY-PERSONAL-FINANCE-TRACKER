export type IncomeType = 'salary' | 'extra' | 'other';
export type SavingsAccountType = 'general' | 'emergency';
export type SavingsTransactionType = 'deposit' | 'withdraw' | 'transfer_in' | 'transfer_out';

export interface Profile {
  id: string;
  email: string;
  full_name: string | null;
  created_at: string;
}

export interface IncomeTransaction {
  id: string;
  user_id: string;
  amount: number;
  income_type: IncomeType;
  description: string;
  transaction_date: string; // YYYY-MM-DD
  note: string;
  created_at: string;
  updated_at: string;
}

export interface ExpenseCategory {
  id: string;
  user_id: string;
  name: string;
  parent_id: string | null;
  budget_amount: number;
  is_active: boolean;
  created_at: string;
}

export interface ExpenseTransaction {
  id: string;
  user_id: string;
  amount: number;
  category_id: string;
  description: string;
  transaction_date: string; // YYYY-MM-DD
  note: string;
  created_at: string;
  updated_at: string;
}

export interface DebtAccount {
  id: string;
  user_id: string;
  debt_name: string;
  initial_amount: number;
  remaining_amount: number;
  target_date: string | null;
  created_at: string;
  updated_at: string;
}

export interface DebtPayment {
  id: string;
  user_id: string;
  debt_id: string;
  amount: number;
  payment_date: string; // YYYY-MM-DD
  note: string;
  created_at: string;
}

export interface SavingsAccount {
  id: string;
  user_id: string;
  account_name: string;
  account_type: SavingsAccountType;
  target_amount: number;
  created_at: string;
}

export interface SavingsTransaction {
  id: string;
  user_id: string;
  savings_account_id: string;
  transaction_type: SavingsTransactionType;
  amount: number;
  transaction_date: string; // YYYY-MM-DD
  note: string;
  created_at: string;
}

export interface MonthlyPlan {
  id: string;
  user_id: string;
  month: number; // 1-12
  year: number;
  planned_income: number;
  planned_expense: number;
  planned_debt_payment: number;
  planned_savings: number;
  unallocated_amount: number;
  created_at: string;
  updated_at: string;
}

export interface MonthlyPlanCategory {
  id: string;
  user_id: string;
  monthly_plan_id: string;
  category_id: string;
  planned_amount: number;
}

export interface BudgetStatus {
  category: ExpenseCategory;
  spent: number;
  budget: number;
  remaining: number;
  percentage: number;
  status: 'safe' | 'warning' | 'over';
}

export interface MonthlyComparison {
  plan: MonthlyPlan;
  label: string;
  ymKey: string;
  actualIncome: number;
  actualExpense: number;
  actualDebtPayment: number;
  actualSavingsNet: number;
  projectedDebtRemaining: number;
  cumulativeSavingsActual: number;
  cumulativeSavingsPlanned: number;
}
