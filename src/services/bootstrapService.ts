import { requireSupabase } from '../lib/supabase';
import {
  DEBT_CONFIG,
  DEFAULT_EXPENSE_CATEGORIES,
  SAVINGS_TARGETS,
  generate15MonthPlanSeeds,
} from '../constants/financialPlan';

const inFlightBootstrap = new Map<string, Promise<void>>();

/**
 * Idempotently initializes default categories, debt account, savings accounts,
 * and 15-month financial plans for the authenticated user without overwriting
 * or duplicating any existing data.
 */
export async function ensureUserFinancialSetup(userId: string): Promise<void> {
  const existing = inFlightBootstrap.get(userId);
  if (existing) {
    return existing;
  }

  const task = runSetup(userId).finally(() => {
    inFlightBootstrap.delete(userId);
  });
  inFlightBootstrap.set(userId, task);
  return task;
}

async function runSetup(userId: string): Promise<void> {
  const supabase = requireSupabase();

  // 1. Expense Categories (only seed if user has none)
  const { data: existingCats, error: catErr } = await supabase
    .from('expense_categories')
    .select('id')
    .eq('user_id', userId)
    .limit(1);

  if (catErr) throw catErr;

  if (!existingCats || existingCats.length === 0) {
    for (const parentSeed of DEFAULT_EXPENSE_CATEGORIES) {
      const { data: parentRow, error: pErr } = await supabase
        .from('expense_categories')
        .insert({
          user_id: userId,
          name: parentSeed.name,
          parent_id: null,
          budget_amount: parentSeed.budget_amount,
          is_active: true,
        })
        .select('id')
        .single();

      if (pErr) throw pErr;

      if (parentSeed.subcategories.length > 0 && parentRow) {
        const subRows = parentSeed.subcategories.map((subName) => ({
          user_id: userId,
          name: subName,
          parent_id: parentRow.id,
          budget_amount: 0,
          is_active: true,
        }));
        const { error: sErr } = await supabase.from('expense_categories').insert(subRows);
        if (sErr) throw sErr;
      }
    }
  }

  // 2. Debt Account (only seed if user has none)
  // Note: Initial 2 payments of 1,250,000 LAK are NOT fabricated with guessed dates;
  // users provide the actual payment dates in the Debt Tracker if not yet recorded.
  const { data: existingDebts, error: debtErr } = await supabase
    .from('debt_accounts')
    .select('id')
    .eq('user_id', userId)
    .limit(1);

  if (debtErr) throw debtErr;

  if (!existingDebts || existingDebts.length === 0) {
    const { error: insertDebtErr } = await supabase.from('debt_accounts').insert({
      user_id: userId,
      debt_name: DEBT_CONFIG.NAME,
      initial_amount: DEBT_CONFIG.INITIAL_AMOUNT,
      remaining_amount: DEBT_CONFIG.INITIAL_AMOUNT,
      target_date: DEBT_CONFIG.TARGET_PAYOFF_DATE,
    });
    if (insertDebtErr) throw insertDebtErr;
  }

  // 3. Savings Accounts (General & Emergency)
  const { data: existingSavings, error: savErr } = await supabase
    .from('savings_accounts')
    .select('id')
    .eq('user_id', userId)
    .limit(1);

  if (savErr) throw savErr;

  if (!existingSavings || existingSavings.length === 0) {
    const { error: insertSavErr } = await supabase.from('savings_accounts').insert([
      {
        user_id: userId,
        account_name: 'เงินเก็บทั่วไป',
        account_type: 'general',
        target_amount: SAVINGS_TARGETS.DEC_2027_TOTAL - SAVINGS_TARGETS.EMERGENCY_FUND,
      },
      {
        user_id: userId,
        account_name: 'เงินฉุกเฉิน',
        account_type: 'emergency',
        target_amount: SAVINGS_TARGETS.EMERGENCY_FUND,
      },
    ]);
    if (insertSavErr) throw insertSavErr;
  }

  // 4. Monthly Plans (15 months: Oct 2026 – Dec 2027) via safe upsert on (user_id, year, month)
  const { data: existingPlans, error: planErr } = await supabase
    .from('monthly_plans')
    .select('year, month')
    .eq('user_id', userId);

  if (planErr) throw planErr;

  const existingKeys = new Set(
    (existingPlans ?? []).map((p: { year: number; month: number }) => `${p.year}-${p.month}`)
  );

  const missingPlans = generate15MonthPlanSeeds()
    .filter((s) => !existingKeys.has(`${s.year}-${s.month}`))
    .map((s) => ({
      user_id: userId,
      ...s,
    }));

  if (missingPlans.length > 0) {
    const { error: insertPlanErr } = await supabase
      .from('monthly_plans')
      .upsert(missingPlans, { onConflict: 'user_id,year,month', ignoreDuplicates: true });
    if (insertPlanErr) throw insertPlanErr;
  }
}
