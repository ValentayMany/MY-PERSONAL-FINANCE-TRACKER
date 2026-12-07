import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { fetchAllFinanceData, type AllFinanceData } from '../services/financeService';

const EMPTY_DATA: AllFinanceData = {
  profile: null,
  incomes: [],
  categories: [],
  expenses: [],
  debts: [],
  debtPayments: [],
  savingsAccounts: [],
  savingsTransactions: [],
  monthlyPlans: [],
};

export function useFinanceData() {
  const { user, initializingData } = useAuth();
  const [data, setData] = useState<AllFinanceData>(EMPTY_DATA);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const requestIdRef = useRef(0);

  const refresh = useCallback(async () => {
    const reqId = ++requestIdRef.current;
    if (!user) {
      setData(EMPTY_DATA);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const result = await fetchAllFinanceData(user.id);
      if (reqId !== requestIdRef.current) return;
      setData(result);
    } catch (err) {
      if (reqId !== requestIdRef.current) return;
      setError(err instanceof Error ? err.message : 'ไม่สามารถโหลดข้อมูลการเงินได้');
    } finally {
      if (reqId === requestIdRef.current) {
        setLoading(false);
      }
    }
  }, [user]);

  useEffect(() => {
    if (!initializingData) {
      void refresh();
    }
  }, [initializingData, refresh]);

  return { data, loading: loading || initializingData, error, refresh };
}
