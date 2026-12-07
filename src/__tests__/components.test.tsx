import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Wallet } from 'lucide-react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ConfirmModal } from '../components/ConfirmModal';
import { StatCard } from '../components/StatCard';
import { ToastProvider, useToast } from '../contexts/ToastContext';
import { ExpensePage } from '../pages/ExpensePage';
import { IncomePage } from '../pages/IncomePage';
import * as financeService from '../services/financeService';
import type { ExpenseCategory, ExpenseTransaction, IncomeTransaction } from '../types/finance';

const mockRefresh = vi.fn().mockResolvedValue(undefined);
const mockUseFinanceData = vi.fn();

vi.mock('../contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'user-1', email: 'test@example.com' },
    session: null,
    profile: null,
    loading: false,
    signIn: vi.fn(),
    signUp: vi.fn(),
    signOut: vi.fn(),
  }),
}));

vi.mock('../hooks/useFinanceData', () => ({
  useFinanceData: () => mockUseFinanceData(),
}));

vi.mock('../services/financeService', () => ({
  createIncome: vi.fn().mockResolvedValue({}),
  updateIncome: vi.fn().mockResolvedValue({}),
  deleteIncome: vi.fn().mockResolvedValue(undefined),
  createExpense: vi.fn().mockResolvedValue({}),
  updateExpense: vi.fn().mockResolvedValue({}),
  deleteExpense: vi.fn().mockResolvedValue(undefined),
}));

function buildEmptyFinanceData() {
  return {
    incomes: [] as IncomeTransaction[],
    expenses: [] as ExpenseTransaction[],
    categories: [] as ExpenseCategory[],
    debts: [],
    debtPayments: [],
    savingsAccounts: [],
    savingsTransactions: [],
    monthlyPlans: [],
  };
}

describe('StatCard', () => {
  it('renders title, value, and optional subtitle', () => {
    render(
      <StatCard
        title="รายรับรวม"
        value="7,500,000 กีบ"
        subtitle="เดือน ต.ค. 2026"
        icon={Wallet}
        tone="blue"
      />
    );

    expect(screen.getByText('รายรับรวม')).toBeInTheDocument();
    expect(screen.getByText('7,500,000 กีบ')).toBeInTheDocument();
    expect(screen.getByText('เดือน ต.ค. 2026')).toBeInTheDocument();
  });
});

describe('ConfirmModal', () => {
  it('renders nothing when closed and handles confirm/cancel when open', () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();

    const { rerender } = render(
      <ConfirmModal
        open={false}
        title="ลบรายการ"
        message="ต้องการลบหรือไม่?"
        onConfirm={onConfirm}
        onCancel={onCancel}
      />
    );

    expect(screen.queryByText('ลบรายการ')).not.toBeInTheDocument();

    rerender(
      <ConfirmModal
        open={true}
        title="ลบรายการ"
        message="ต้องการลบหรือไม่?"
        confirmLabel="ลบเลย"
        onConfirm={onConfirm}
        onCancel={onCancel}
      />
    );

    expect(screen.getByText('ลบรายการ')).toBeInTheDocument();
    expect(screen.getByText('ต้องการลบหรือไม่?')).toBeInTheDocument();

    fireEvent.click(screen.getByText('ยกเลิก'));
    expect(onCancel).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByText('ลบเลย'));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('disables buttons and shows loading state', () => {
    render(
      <ConfirmModal
        open={true}
        title="ลบรายการ"
        message="กำลังลบ"
        loading={true}
        onConfirm={vi.fn()}
        onCancel={vi.fn()}
      />
    );

    expect(screen.getByText('ยกเลิก')).toBeDisabled();
    expect(screen.getByText('กำลังดำเนินการ...')).toBeDisabled();
  });
});

describe('ToastProvider & useToast', () => {
  const ToastTrigger: React.FC = () => {
    const { showToast } = useToast();
    return (
      <button type="button" onClick={() => showToast('บันทึกสำเร็จ', 'success')}>
        Trigger
      </button>
    );
  };

  it('displays and dismisses toast messages', () => {
    render(
      <ToastProvider>
        <ToastTrigger />
      </ToastProvider>
    );

    fireEvent.click(screen.getByText('Trigger'));
    expect(screen.getByText('บันทึกสำเร็จ')).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText('ปิดการแจ้งเตือน'));
    expect(screen.queryByText('บันทึกสำเร็จ')).not.toBeInTheDocument();
  });

  it('throws error when useToast is called outside ToastProvider', () => {
    const Broken: React.FC = () => {
      useToast();
      return null;
    };
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => render(<Broken />)).toThrow('useToast must be used within ToastProvider');
    spy.mockRestore();
  });
});

describe('IncomePage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseFinanceData.mockReturnValue({
      data: {
        ...buildEmptyFinanceData(),
        incomes: [
          {
            id: 'inc-1',
            user_id: 'user-1',
            amount: 7_500_000,
            income_type: 'salary',
            description: 'เงินเดือน ต.ค.',
            transaction_date: '2026-10-25',
            note: '',
            created_at: '2026-10-25T00:00:00Z',
            updated_at: '2026-10-25T00:00:00Z',
          },
        ],
      },
      loading: false,
      refresh: mockRefresh,
    });
  });

  it('renders summary totals and submits a valid new income', async () => {
    render(
      <ToastProvider>
        <IncomePage />
      </ToastProvider>
    );

    expect(screen.getAllByText('7,500,000 กีบ').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('เงินเดือน ต.ค.').length).toBeGreaterThanOrEqual(1);

    fireEvent.change(screen.getByPlaceholderText('เช่น 7500000'), {
      target: { value: '500000' },
    });
    fireEvent.change(screen.getByPlaceholderText('เช่น เงินเดือนประจำเดือน'), {
      target: { value: 'โบนัสพิเศษ' },
    });

    const form = screen.getByPlaceholderText('เช่น 7500000').closest('form')!;
    fireEvent.submit(form);

    await waitFor(() => {
      expect(financeService.createIncome).toHaveBeenCalledWith(
        'user-1',
        expect.objectContaining({
          amount: 500_000,
          income_type: 'salary',
          description: 'โบนัสพิเศษ',
        })
      );
    });
    expect(mockRefresh).toHaveBeenCalled();
    expect(screen.getByText('บันทึกรายรับเรียบร้อยแล้ว')).toBeInTheDocument();
  });

  it('shows error toast and skips service call when amount is <= 0', async () => {
    render(
      <ToastProvider>
        <IncomePage />
      </ToastProvider>
    );

    fireEvent.change(screen.getByPlaceholderText('เช่น 7500000'), {
      target: { value: '0' },
    });
    fireEvent.change(screen.getByPlaceholderText('เช่น เงินเดือนประจำเดือน'), {
      target: { value: 'รายการทดสอบ' },
    });

    const form = screen.getByPlaceholderText('เช่น 7500000').closest('form')!;
    fireEvent.submit(form);

    await waitFor(() => {
      expect(screen.getByText('กรุณาระบุจำนวนเงินที่มากกว่า 0')).toBeInTheDocument();
    });
    expect(financeService.createIncome).not.toHaveBeenCalled();
  });
});

describe('ExpensePage', () => {
  const currentMonth = new Date().toISOString().slice(0, 7);
  const currentDate = `${currentMonth}-10`;

  beforeEach(() => {
    vi.clearAllMocks();
    mockUseFinanceData.mockReturnValue({
      data: {
        ...buildEmptyFinanceData(),
        categories: [
          {
            id: 'cat-rent',
            user_id: 'user-1',
            name: 'ค่าที่พัก (จ่ายเอง)',
            parent_id: null,
            budget_amount: 600_000,
            is_active: true,
            created_at: '2026-10-01T00:00:00Z',
          },
          {
            id: 'sub-rent',
            user_id: 'user-1',
            name: 'ค่าเช่าห้อง',
            parent_id: 'cat-rent',
            budget_amount: 0,
            is_active: true,
            created_at: '2026-10-01T00:00:00Z',
          },
          {
            id: 'cat-daily',
            user_id: 'user-1',
            name: 'ค่าใช้จ่ายในชีวิตประจำวัน',
            parent_id: null,
            budget_amount: 2_500_000,
            is_active: true,
            created_at: '2026-10-01T00:00:00Z',
          },
        ],
        expenses: [
          {
            id: 'exp-1',
            user_id: 'user-1',
            amount: 500_000,
            category_id: 'sub-rent',
            description: 'ค่าเช่า',
            transaction_date: currentDate,
            note: '',
            created_at: '2026-10-10T00:00:00Z',
            updated_at: '2026-10-10T00:00:00Z',
          },
        ],
      },
      loading: false,
      refresh: mockRefresh,
    });
  });

  it('displays budget status badges and allows over-budget expense with warning toast', async () => {
    render(
      <ToastProvider>
        <ExpensePage />
      </ToastProvider>
    );

    // 500k / 600k = 83% -> warning ('ใกล้เต็มงบ'), 0 / 2.5M -> safe ('ยังอยู่ในงบ')
    expect(screen.getByText(/ใกล้เต็มงบ/)).toBeInTheDocument();
    expect(screen.getByText(/ยังอยู่ในงบ/)).toBeInTheDocument();

    // Add 200k to rent -> 700k > 600k budget -> allowed with warning toast
    const amountInput = screen.getByPlaceholderText('เช่น 150000');
    const descInput = screen.getByPlaceholderText('เช่น ค่าอาหารกลางวัน');
    fireEvent.change(amountInput, { target: { value: '200000' } });
    fireEvent.change(descInput, { target: { value: 'ค่าน้ำค่าไฟเพิ่ม' } });

    const form = amountInput.closest('form')!;
    fireEvent.submit(form);

    await waitFor(() => {
      expect(financeService.createExpense).toHaveBeenCalledWith(
        'user-1',
        expect.objectContaining({
          amount: 200_000,
          category_id: 'sub-rent',
          description: 'ค่าน้ำค่าไฟเพิ่ม',
        })
      );
    });
    expect(
      screen.getByText('บันทึกรายจ่ายแล้ว (แจ้งเตือน: หมวดหมู่นี้ใช้จ่ายเกินงบประมาณแล้ว)')
    ).toBeInTheDocument();
  });
});
