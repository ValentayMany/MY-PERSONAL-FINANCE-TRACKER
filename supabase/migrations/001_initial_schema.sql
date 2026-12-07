-- ============================================================================
-- My Personal Finance Tracker 2026–2027
-- Idempotent PostgreSQL Migration for Supabase (Schema, Indexes, Triggers, RLS)
-- Safe to re-run without duplicating tables or overwriting existing data.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. PROFILES
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  full_name TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Auto-create profile when a new auth user signs up
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name)
  VALUES (
    NEW.id,
    COALESCE(NEW.email, ''),
    COALESCE(NEW.raw_user_meta_data->>'full_name', '')
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- ----------------------------------------------------------------------------
-- 2. EXPENSE CATEGORIES
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.expense_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  parent_id UUID REFERENCES public.expense_categories(id) ON DELETE CASCADE,
  budget_amount BIGINT NOT NULL DEFAULT 0 CHECK (budget_amount >= 0),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_expense_categories_user_id
  ON public.expense_categories(user_id);
CREATE INDEX IF NOT EXISTS idx_expense_categories_parent_id
  ON public.expense_categories(parent_id);

-- ----------------------------------------------------------------------------
-- 3. INCOME TRANSACTIONS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.income_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  amount BIGINT NOT NULL CHECK (amount > 0),
  income_type TEXT NOT NULL CHECK (income_type IN ('salary', 'extra', 'other')),
  description TEXT NOT NULL,
  transaction_date DATE NOT NULL,
  note TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_income_transactions_user_date
  ON public.income_transactions(user_id, transaction_date DESC);

-- ----------------------------------------------------------------------------
-- 4. EXPENSE TRANSACTIONS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.expense_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  amount BIGINT NOT NULL CHECK (amount > 0),
  category_id UUID NOT NULL REFERENCES public.expense_categories(id) ON DELETE RESTRICT,
  description TEXT NOT NULL,
  transaction_date DATE NOT NULL,
  note TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_expense_transactions_user_date
  ON public.expense_transactions(user_id, transaction_date DESC);
CREATE INDEX IF NOT EXISTS idx_expense_transactions_category
  ON public.expense_transactions(category_id);

-- ----------------------------------------------------------------------------
-- 5. DEBT ACCOUNTS & DEBT PAYMENTS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.debt_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  debt_name TEXT NOT NULL,
  initial_amount BIGINT NOT NULL CHECK (initial_amount >= 0),
  remaining_amount BIGINT NOT NULL CHECK (remaining_amount >= 0),
  target_date DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_debt_accounts_user_id
  ON public.debt_accounts(user_id);

CREATE TABLE IF NOT EXISTS public.debt_payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  debt_id UUID NOT NULL REFERENCES public.debt_accounts(id) ON DELETE CASCADE,
  amount BIGINT NOT NULL CHECK (amount > 0),
  payment_date DATE NOT NULL,
  note TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_debt_payments_user_debt
  ON public.debt_payments(user_id, debt_id, payment_date DESC);

-- Trigger to recalculate debt_accounts.remaining_amount from actual payments only
CREATE OR REPLACE FUNCTION public.recalculate_debt_remaining()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_debt_id UUID;
  v_total_paid BIGINT;
BEGIN
  v_debt_id := COALESCE(NEW.debt_id, OLD.debt_id);

  SELECT COALESCE(SUM(amount), 0) INTO v_total_paid
  FROM public.debt_payments
  WHERE debt_id = v_debt_id;

  UPDATE public.debt_accounts
  SET remaining_amount = GREATEST(0, initial_amount - v_total_paid),
      updated_at = NOW()
  WHERE id = v_debt_id;

  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS trg_recalculate_debt_remaining ON public.debt_payments;
CREATE TRIGGER trg_recalculate_debt_remaining
  AFTER INSERT OR UPDATE OR DELETE ON public.debt_payments
  FOR EACH ROW
  EXECUTE FUNCTION public.recalculate_debt_remaining();

-- ----------------------------------------------------------------------------
-- 6. SAVINGS ACCOUNTS & SAVINGS TRANSACTIONS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.savings_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  account_name TEXT NOT NULL,
  account_type TEXT NOT NULL CHECK (account_type IN ('general', 'emergency')),
  target_amount BIGINT NOT NULL DEFAULT 0 CHECK (target_amount >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_savings_accounts_user_id
  ON public.savings_accounts(user_id);

CREATE TABLE IF NOT EXISTS public.savings_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  savings_account_id UUID NOT NULL REFERENCES public.savings_accounts(id) ON DELETE CASCADE,
  transaction_type TEXT NOT NULL CHECK (transaction_type IN ('deposit', 'withdraw', 'transfer_in', 'transfer_out')),
  amount BIGINT NOT NULL CHECK (amount > 0),
  transaction_date DATE NOT NULL,
  note TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_savings_transactions_user_account
  ON public.savings_transactions(user_id, savings_account_id, transaction_date DESC);

-- ----------------------------------------------------------------------------
-- 7. MONTHLY PLANS & MONTHLY PLAN CATEGORIES (15 months: Oct 2026 - Dec 2027)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.monthly_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  month INT NOT NULL CHECK (month BETWEEN 1 AND 12),
  year INT NOT NULL CHECK (year BETWEEN 2020 AND 2100),
  planned_income BIGINT NOT NULL DEFAULT 0 CHECK (planned_income >= 0),
  planned_expense BIGINT NOT NULL DEFAULT 0 CHECK (planned_expense >= 0),
  planned_debt_payment BIGINT NOT NULL DEFAULT 0 CHECK (planned_debt_payment >= 0),
  planned_savings BIGINT NOT NULL DEFAULT 0 CHECK (planned_savings >= 0),
  unallocated_amount BIGINT NOT NULL DEFAULT 0 CHECK (unallocated_amount >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, year, month)
);

CREATE INDEX IF NOT EXISTS idx_monthly_plans_user_ym
  ON public.monthly_plans(user_id, year, month);

CREATE TABLE IF NOT EXISTS public.monthly_plan_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  monthly_plan_id UUID NOT NULL REFERENCES public.monthly_plans(id) ON DELETE CASCADE,
  category_id UUID NOT NULL REFERENCES public.expense_categories(id) ON DELETE CASCADE,
  planned_amount BIGINT NOT NULL DEFAULT 0 CHECK (planned_amount >= 0),
  UNIQUE (monthly_plan_id, category_id)
);

CREATE INDEX IF NOT EXISTS idx_monthly_plan_categories_plan
  ON public.monthly_plan_categories(monthly_plan_id);

-- ----------------------------------------------------------------------------
-- 8. UPDATED_AT TRIGGER HELPER
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_income_updated_at ON public.income_transactions;
CREATE TRIGGER trg_income_updated_at
  BEFORE UPDATE ON public.income_transactions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_expense_updated_at ON public.expense_transactions;
CREATE TRIGGER trg_expense_updated_at
  BEFORE UPDATE ON public.expense_transactions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_debt_updated_at ON public.debt_accounts;
CREATE TRIGGER trg_debt_updated_at
  BEFORE UPDATE ON public.debt_accounts
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_monthly_plans_updated_at ON public.monthly_plans;
CREATE TRIGGER trg_monthly_plans_updated_at
  BEFORE UPDATE ON public.monthly_plans
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 9. ROW LEVEL SECURITY (RLS) POLICIES
-- ----------------------------------------------------------------------------
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expense_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.income_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expense_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.debt_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.debt_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.savings_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.savings_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.monthly_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.monthly_plan_categories ENABLE ROW LEVEL SECURITY;

-- Profiles
DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
CREATE POLICY "Users can view own profile" ON public.profiles
  FOR SELECT USING (auth.uid() = id);
DROP POLICY IF EXISTS "Users can insert own profile" ON public.profiles;
CREATE POLICY "Users can insert own profile" ON public.profiles
  FOR INSERT WITH CHECK (auth.uid() = id);
DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
CREATE POLICY "Users can update own profile" ON public.profiles
  FOR UPDATE USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

-- Helper macro pattern for user_id-owned tables
-- expense_categories
DROP POLICY IF EXISTS "Own expense_categories select" ON public.expense_categories;
CREATE POLICY "Own expense_categories select" ON public.expense_categories
  FOR SELECT USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Own expense_categories insert" ON public.expense_categories;
CREATE POLICY "Own expense_categories insert" ON public.expense_categories
  FOR INSERT WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Own expense_categories update" ON public.expense_categories;
CREATE POLICY "Own expense_categories update" ON public.expense_categories
  FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Own expense_categories delete" ON public.expense_categories;
CREATE POLICY "Own expense_categories delete" ON public.expense_categories
  FOR DELETE USING (auth.uid() = user_id);

-- income_transactions
DROP POLICY IF EXISTS "Own income_transactions select" ON public.income_transactions;
CREATE POLICY "Own income_transactions select" ON public.income_transactions
  FOR SELECT USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Own income_transactions insert" ON public.income_transactions;
CREATE POLICY "Own income_transactions insert" ON public.income_transactions
  FOR INSERT WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Own income_transactions update" ON public.income_transactions;
CREATE POLICY "Own income_transactions update" ON public.income_transactions
  FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Own income_transactions delete" ON public.income_transactions;
CREATE POLICY "Own income_transactions delete" ON public.income_transactions
  FOR DELETE USING (auth.uid() = user_id);

-- expense_transactions
DROP POLICY IF EXISTS "Own expense_transactions select" ON public.expense_transactions;
CREATE POLICY "Own expense_transactions select" ON public.expense_transactions
  FOR SELECT USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Own expense_transactions insert" ON public.expense_transactions;
CREATE POLICY "Own expense_transactions insert" ON public.expense_transactions
  FOR INSERT WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Own expense_transactions update" ON public.expense_transactions;
CREATE POLICY "Own expense_transactions update" ON public.expense_transactions
  FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Own expense_transactions delete" ON public.expense_transactions;
CREATE POLICY "Own expense_transactions delete" ON public.expense_transactions
  FOR DELETE USING (auth.uid() = user_id);

-- debt_accounts
DROP POLICY IF EXISTS "Own debt_accounts select" ON public.debt_accounts;
CREATE POLICY "Own debt_accounts select" ON public.debt_accounts
  FOR SELECT USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Own debt_accounts insert" ON public.debt_accounts;
CREATE POLICY "Own debt_accounts insert" ON public.debt_accounts
  FOR INSERT WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Own debt_accounts update" ON public.debt_accounts;
CREATE POLICY "Own debt_accounts update" ON public.debt_accounts
  FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Own debt_accounts delete" ON public.debt_accounts;
CREATE POLICY "Own debt_accounts delete" ON public.debt_accounts
  FOR DELETE USING (auth.uid() = user_id);

-- debt_payments
DROP POLICY IF EXISTS "Own debt_payments select" ON public.debt_payments;
CREATE POLICY "Own debt_payments select" ON public.debt_payments
  FOR SELECT USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Own debt_payments insert" ON public.debt_payments;
CREATE POLICY "Own debt_payments insert" ON public.debt_payments
  FOR INSERT WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Own debt_payments update" ON public.debt_payments;
CREATE POLICY "Own debt_payments update" ON public.debt_payments
  FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Own debt_payments delete" ON public.debt_payments;
CREATE POLICY "Own debt_payments delete" ON public.debt_payments
  FOR DELETE USING (auth.uid() = user_id);

-- savings_accounts
DROP POLICY IF EXISTS "Own savings_accounts select" ON public.savings_accounts;
CREATE POLICY "Own savings_accounts select" ON public.savings_accounts
  FOR SELECT USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Own savings_accounts insert" ON public.savings_accounts;
CREATE POLICY "Own savings_accounts insert" ON public.savings_accounts
  FOR INSERT WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Own savings_accounts update" ON public.savings_accounts;
CREATE POLICY "Own savings_accounts update" ON public.savings_accounts
  FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Own savings_accounts delete" ON public.savings_accounts;
CREATE POLICY "Own savings_accounts delete" ON public.savings_accounts
  FOR DELETE USING (auth.uid() = user_id);

-- savings_transactions
DROP POLICY IF EXISTS "Own savings_transactions select" ON public.savings_transactions;
CREATE POLICY "Own savings_transactions select" ON public.savings_transactions
  FOR SELECT USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Own savings_transactions insert" ON public.savings_transactions;
CREATE POLICY "Own savings_transactions insert" ON public.savings_transactions
  FOR INSERT WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Own savings_transactions update" ON public.savings_transactions;
CREATE POLICY "Own savings_transactions update" ON public.savings_transactions
  FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Own savings_transactions delete" ON public.savings_transactions;
CREATE POLICY "Own savings_transactions delete" ON public.savings_transactions
  FOR DELETE USING (auth.uid() = user_id);

-- monthly_plans
DROP POLICY IF EXISTS "Own monthly_plans select" ON public.monthly_plans;
CREATE POLICY "Own monthly_plans select" ON public.monthly_plans
  FOR SELECT USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Own monthly_plans insert" ON public.monthly_plans;
CREATE POLICY "Own monthly_plans insert" ON public.monthly_plans
  FOR INSERT WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Own monthly_plans update" ON public.monthly_plans;
CREATE POLICY "Own monthly_plans update" ON public.monthly_plans
  FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Own monthly_plans delete" ON public.monthly_plans;
CREATE POLICY "Own monthly_plans delete" ON public.monthly_plans
  FOR DELETE USING (auth.uid() = user_id);

-- monthly_plan_categories
DROP POLICY IF EXISTS "Own monthly_plan_categories select" ON public.monthly_plan_categories;
CREATE POLICY "Own monthly_plan_categories select" ON public.monthly_plan_categories
  FOR SELECT USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Own monthly_plan_categories insert" ON public.monthly_plan_categories;
CREATE POLICY "Own monthly_plan_categories insert" ON public.monthly_plan_categories
  FOR INSERT WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Own monthly_plan_categories update" ON public.monthly_plan_categories;
CREATE POLICY "Own monthly_plan_categories update" ON public.monthly_plan_categories
  FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Own monthly_plan_categories delete" ON public.monthly_plan_categories;
CREATE POLICY "Own monthly_plan_categories delete" ON public.monthly_plan_categories
  FOR DELETE USING (auth.uid() = user_id);
