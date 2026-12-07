export const PLAN_START_YEAR = 2026;
export const PLAN_START_MONTH = 10; // ต.ค. 2026
export const PLAN_END_YEAR = 2027;
export const PLAN_END_MONTH = 12; // ธ.ค. 2027

export const DEFAULT_MONTHLY_INCOME = 7_500_000;
export const DEFAULT_MONTHLY_EXPENSE = 3_850_000;
export const DEFAULT_MONTHLY_SURPLUS = DEFAULT_MONTHLY_INCOME - DEFAULT_MONTHLY_EXPENSE; // 3,650,000
export const CANCELLED_MOM_ALLOCATION = 1_000_000; // ยกเลิกหมวดให้แม่ -> เก็บเป็น unallocated

export const DEBT_CONFIG = {
  NAME: 'หนี้สินหลัก 2026–2027',
  INITIAL_AMOUNT: 7_000_000,
  EXPECTED_INITIAL_PAYMENTS_COUNT: 2,
  EXPECTED_INSTALLMENT_AMOUNT: 1_250_000,
  TARGET_PAYOFF_DATE: '2027-03-31',
};

export const SAVINGS_TARGETS = {
  EMERGENCY_FUND: 4_500_000,
  NOV_2027_TOTAL: 30_000_000,
  DEC_2027_TOTAL: 32_750_000,
};

export interface DefaultCategorySeed {
  name: string;
  budget_amount: number;
  subcategories: string[];
}

// หมวดให้แม่ (1,000,000) ถูกยกเลิกออกจากแผนปัจจุบันทั้งหมด
export const DEFAULT_EXPENSE_CATEGORIES: DefaultCategorySeed[] = [
  {
    name: 'ค่าที่พัก (จ่ายเอง)',
    budget_amount: 600_000,
    subcategories: ['ค่าเช่าห้อง / ค่าที่พัก'],
  },
  {
    name: 'ค่าใช้จ่ายในชีวิตประจำวัน',
    budget_amount: 2_500_000,
    subcategories: [
      'ค่าอาหารและน้ำดื่ม',
      'ค่าเดินทาง',
      'ค่าน้ำและค่าไฟ',
      'ค่าโทรศัพท์และอินเทอร์เน็ต',
      'ของใช้จำเป็น',
    ],
  },
  {
    name: 'เงินส่วนตัว',
    budget_amount: 750_000,
    subcategories: [
      'เสื้อผ้าและรองเท้า',
      'เกมและแอปพลิเคชัน',
      'กาแฟและขนม',
      'ดูหนัง ท่องเที่ยว และพักผ่อน',
      'อื่น ๆ',
    ],
  },
];

export interface MonthlyPlanSeed {
  year: number;
  month: number;
  planned_income: number;
  planned_expense: number;
  planned_debt_payment: number;
  planned_savings: number;
  unallocated_amount: number;
}

export function generate15MonthPlanSeeds(): MonthlyPlanSeed[] {
  const seeds: MonthlyPlanSeed[] = [];
  let year = PLAN_START_YEAR;
  let month = PLAN_START_MONTH;

  for (let i = 0; i < 15; i++) {
    let plannedDebt = 0;
    if (year === 2026 && month >= 10) {
      plannedDebt = 1_250_000;
    } else if (year === 2027 && month <= 2) {
      plannedDebt = 1_250_000;
    } else if (year === 2027 && month === 3) {
      plannedDebt = 750_000;
    } else {
      plannedDebt = 0;
    }

    // เงิน 1,000,000 ที่เหลือจากการยกเลิกหมวดให้แม่ ไม่ถูกนำไปเพิ่มเงินออมหรือจ่ายหนี้โดยอัตโนมัติ
    const unallocated = CANCELLED_MOM_ALLOCATION;
    const plannedSavings = Math.max(
      0,
      DEFAULT_MONTHLY_SURPLUS - plannedDebt - unallocated
    );

    seeds.push({
      year,
      month,
      planned_income: DEFAULT_MONTHLY_INCOME,
      planned_expense: DEFAULT_MONTHLY_EXPENSE,
      planned_debt_payment: plannedDebt,
      planned_savings: plannedSavings,
      unallocated_amount: unallocated,
    });

    month += 1;
    if (month > 12) {
      month = 1;
      year += 1;
    }
  }

  return seeds;
}
