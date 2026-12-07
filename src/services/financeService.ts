import { requireSupabase } from '../lib/supabase';
import type {
  DebtAccount,
  DebtPayment,
  ExpenseCategory,
  ExpenseTransaction,
  IncomeTransaction,
  IncomeType,
  MonthlyPlan,
  Profile,
  SavingsAccount,
  SavingsTransaction,
  SavingsTransactionType,
} from '../types/finance';

export interface AllFinanceData {
  profile: Profile | null;
  incomes: IncomeTransaction[];
  categories: ExpenseCategory[];
  expenses: ExpenseTransaction[];
  debts: DebtAccount[];
  debtPayments: DebtPayment[];
  savingsAccounts: SavingsAccount[];
  savingsTransactions: SavingsTransaction[];
  monthlyPlans: MonthlyPlan[];
}

export async function fetchAllFinanceData(userId: string): Promise<AllFinanceData> {
  const supabase = requireSupabase();

  const [
    profileRes,
    incomesRes,
    categoriesRes,
    expensesRes,
    debtsRes,
    debtPaymentsRes,
    savingsAccountsRes,
    savingsTxRes,
    monthlyPlansRes,
  ] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', userId).maybeSingle(),
    supabase
      .from('income_transactions')
      .select('*')
      .eq('user_id', userId)
      .order('transaction_date', { ascending: false })
      .order('created_at', { ascending: false }),
    supabase
      .from('expense_categories')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: true }),
    supabase
      .from('expense_transactions')
      .select('*')
      .eq('user_id', userId)
      .order('transaction_date', { ascending: false })
      .order('created_at', { ascending: false }),
    supabase
      .from('debt_accounts')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: true }),
    supabase
      .from('debt_payments')
      .select('*')
      .eq('user_id', userId)
      .order('payment_date', { ascending: false })
      .order('created_at', { ascending: false }),
    supabase
      .from('savings_accounts')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: true }),
    supabase
      .from('savings_transactions')
      .select('*')
      .eq('user_id', userId)
      .order('transaction_date', { ascending: false })
      .order('created_at', { ascending: false }),
    supabase
      .from('monthly_plans')
      .select('*')
      .eq('user_id', userId)
      .order('year', { ascending: true })
      .order('month', { ascending: true }),
  ]);

  const errors = [
    profileRes.error,
    incomesRes.error,
    categoriesRes.error,
    expensesRes.error,
    debtsRes.error,
    debtPaymentsRes.error,
    savingsAccountsRes.error,
    savingsTxRes.error,
    monthlyPlansRes.error,
  ].filter(Boolean);

  if (errors.length > 0) {
    throw new Error(errors[0]!.message);
  }

  return {
    profile: (profileRes.data as Profile | null) ?? null,
    incomes: (incomesRes.data as IncomeTransaction[]) ?? [],
    categories: (categoriesRes.data as ExpenseCategory[]) ?? [],
    expenses: (expensesRes.data as ExpenseTransaction[]) ?? [],
    debts: (debtsRes.data as DebtAccount[]) ?? [],
    debtPayments: (debtPaymentsRes.data as DebtPayment[]) ?? [],
    savingsAccounts: (savingsAccountsRes.data as SavingsAccount[]) ?? [],
    savingsTransactions: (savingsTxRes.data as SavingsTransaction[]) ?? [],
    monthlyPlans: (monthlyPlansRes.data as MonthlyPlan[]) ?? [],
  };
}

// --- INCOME ---
export async function createIncome(
  userId: string,
  payload: {
    amount: number;
    income_type: IncomeType;
    description: string;
    transaction_date: string;
    note?: string;
  }
): Promise<void> {
  const supabase = requireSupabase();
  const { error } = await supabase.from('income_transactions').insert({
    user_id: userId,
    amount: payload.amount,
    income_type: payload.income_type,
    description: payload.description.trim(),
    transaction_date: payload.transaction_date,
    note: payload.note?.trim() ?? '',
  });
  if (error) throw error;
}

export async function updateIncome(
  id: string,
  userId: string,
  payload: {
    amount: number;
    income_type: IncomeType;
    description: string;
    transaction_date: string;
    note?: string;
  }
): Promise<void> {
  const supabase = requireSupabase();
  const { error } = await supabase
    .from('income_transactions')
    .update({
      amount: payload.amount,
      income_type: payload.income_type,
      description: payload.description.trim(),
      transaction_date: payload.transaction_date,
      note: payload.note?.trim() ?? '',
    })
    .eq('id', id)
    .eq('user_id', userId);
  if (error) throw error;
}

export async function deleteIncome(id: string, userId: string): Promise<void> {
  const supabase = requireSupabase();
  const { error } = await supabase
    .from('income_transactions')
    .delete()
    .eq('id', id)
    .eq('user_id', userId);
  if (error) throw error;
}

// --- EXPENSE ---
export async function createExpense(
  userId: string,
  payload: {
    amount: number;
    category_id: string;
    description: string;
    transaction_date: string;
    note?: string;
  }
): Promise<void> {
  const supabase = requireSupabase();
  const { error } = await supabase.from('expense_transactions').insert({
    user_id: userId,
    amount: payload.amount,
    category_id: payload.category_id,
    description: payload.description.trim(),
    transaction_date: payload.transaction_date,
    note: payload.note?.trim() ?? '',
  });
  if (error) throw error;
}

export async function updateExpense(
  id: string,
  userId: string,
  payload: {
    amount: number;
    category_id: string;
    description: string;
    transaction_date: string;
    note?: string;
  }
): Promise<void> {
  const supabase = requireSupabase();
  const { error } = await supabase
    .from('expense_transactions')
    .update({
      amount: payload.amount,
      category_id: payload.category_id,
      description: payload.description.trim(),
      transaction_date: payload.transaction_date,
      note: payload.note?.trim() ?? '',
    })
    .eq('id', id)
    .eq('user_id', userId);
  if (error) throw error;
}

export async function deleteExpense(id: string, userId: string): Promise<void> {
  const supabase = requireSupabase();
  const { error } = await supabase
    .from('expense_transactions')
    .delete()
    .eq('id', id)
    .eq('user_id', userId);
  if (error) throw error;
}

// --- DEBT PAYMENTS ---
export async function createDebtPayment(
  userId: string,
  payload: {
    debt_id: string;
    amount: number;
    payment_date: string;
    note?: string;
  }
): Promise<void> {
  const supabase = requireSupabase();
  const { error } = await supabase.from('debt_payments').insert({
    user_id: userId,
    debt_id: payload.debt_id,
    amount: payload.amount,
    payment_date: payload.payment_date,
    note: payload.note?.trim() ?? '',
  });
  if (error) throw error;
}

export async function createDebtPaymentsBatch(
  userId: string,
  payments: Array<{
    debt_id: string;
    amount: number;
    payment_date: string;
    note?: string;
  }>
): Promise<void> {
  if (payments.length === 0) return;
  const supabase = requireSupabase();
  const { error } = await supabase.from('debt_payments').insert(
    payments.map((p) => ({
      user_id: userId,
      debt_id: p.debt_id,
      amount: p.amount,
      payment_date: p.payment_date,
      note: p.note?.trim() ?? '',
    }))
  );
  if (error) throw error;
}

export async function deleteDebtPayment(id: string, userId: string): Promise<void> {
  const supabase = requireSupabase();
  const { error } = await supabase
    .from('debt_payments')
    .delete()
    .eq('id', id)
    .eq('user_id', userId);
  if (error) throw error;
}

// --- SAVINGS ---
export async function createSavingsTransaction(
  userId: string,
  payload: {
    savings_account_id: string;
    transaction_type: SavingsTransactionType;
    amount: number;
    transaction_date: string;
    note?: string;
  }
): Promise<void> {
  const supabase = requireSupabase();
  const { error } = await supabase.from('savings_transactions').insert({
    user_id: userId,
    savings_account_id: payload.savings_account_id,
    transaction_type: payload.transaction_type,
    amount: payload.amount,
    transaction_date: payload.transaction_date,
    note: payload.note?.trim() ?? '',
  });
  if (error) throw error;
}

export async function updateSavingsTransaction(
  id: string,
  userId: string,
  payload: {
    savings_account_id: string;
    transaction_type: SavingsTransactionType;
    amount: number;
    transaction_date: string;
    note?: string;
  }
): Promise<void> {
  const supabase = requireSupabase();
  const { error } = await supabase
    .from('savings_transactions')
    .update({
      savings_account_id: payload.savings_account_id,
      transaction_type: payload.transaction_type,
      amount: payload.amount,
      transaction_date: payload.transaction_date,
      note: payload.note?.trim() ?? '',
    })
    .eq('id', id)
    .eq('user_id', userId);
  if (error) throw error;
}

export async function deleteSavingsTransaction(id: string, userId: string): Promise<void> {
  const supabase = requireSupabase();
  const { error } = await supabase
    .from('savings_transactions')
    .delete()
    .eq('id', id)
    .eq('user_id', userId);
  if (error) throw error;
}

export async function transferBetweenSavings(
  userId: string,
  payload: {
    fromAccountId: string;
    toAccountId: string;
    amount: number;
    transaction_date: string;
    note?: string;
  }
): Promise<void> {
  if (!payload.fromAccountId || !payload.toAccountId || payload.fromAccountId === payload.toAccountId) {
    throw new Error('บัญชีต้นทางและปลายทางต้องแตกต่างกัน');
  }
  if (!Number.isFinite(payload.amount) || payload.amount <= 0) {
    throw new Error('จำนวนเงินที่โอนต้องมากกว่า 0');
  }
  const supabase = requireSupabase();
  const baseNote = payload.note?.trim() ? `โอนย้ายระหว่างบัญชี: ${payload.note.trim()}` : 'โอนย้ายระหว่างบัญชีออมทรัพย์';
  const { error } = await supabase.from('savings_transactions').insert([
    {
      user_id: userId,
      savings_account_id: payload.fromAccountId,
      transaction_type: 'transfer_out',
      amount: payload.amount,
      transaction_date: payload.transaction_date,
      note: baseNote,
    },
    {
      user_id: userId,
      savings_account_id: payload.toAccountId,
      transaction_type: 'transfer_in',
      amount: payload.amount,
      transaction_date: payload.transaction_date,
      note: baseNote,
    },
  ]);
  if (error) throw error;
}

// --- MONTHLY PLANS ---
export async function updateMonthlyPlan(
  id: string,
  userId: string,
  payload: {
    planned_income: number;
    planned_expense: number;
    planned_debt_payment: number;
    planned_savings: number;
    unallocated_amount: number;
  }
): Promise<void> {
  const supabase = requireSupabase();
  const { error } = await supabase
    .from('monthly_plans')
    .update(payload)
    .eq('id', id)
    .eq('user_id', userId);
  if (error) throw error;
}

// --- PROFILE ---
export async function updateProfileName(userId: string, fullName: string): Promise<void> {
  const supabase = requireSupabase();
  const { error } = await supabase
    .from('profiles')
    .update({ full_name: fullName.trim() })
    .eq('id', userId);
  if (error) throw error;
}
