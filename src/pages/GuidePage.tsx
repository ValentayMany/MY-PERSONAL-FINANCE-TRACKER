import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen,
  LayoutDashboard,
  TrendingUp,
  TrendingDown,
  CreditCard,
  PiggyBank,
  CalendarRange,
  FileBarChart2,
  Settings,
  Smartphone,
  HelpCircle,
  ArrowRight,
  CheckCircle2,
} from 'lucide-react';

type GuideTab = 'overview' | 'pages' | 'mobile' | 'faq';

const PAGE_GUIDES = [
  {
    title: '1. Dashboard (ภาพรวม)',
    to: '/',
    icon: LayoutDashboard,
    tone: 'bg-blue-50 text-blue-600',
    points: [
      'แถบด้านบนสุดแสดง "เงินคงเหลือจริงเดือนนี้" (รายรับจริง − รายจ่ายจริง − จ่ายหนี้จริง) พร้อมหลอดงบประมาณ',
      'มีปุ่มลัด 4 ปุ่ม กดไปบันทึกรายรับ รายจ่าย จ่ายหนี้ หรือฝากเงินออมได้ทันที',
      'เปลี่ยนเดือนที่ต้องการดูได้ที่มุมขวาบน การ์ดและกราฟทั้ง 5 ชุดจะอัปเดตตามเดือนที่เลือก',
    ],
  },
  {
    title: '2. รายรับ (Income)',
    to: '/income',
    icon: TrendingUp,
    tone: 'bg-blue-50 text-blue-600',
    points: [
      'กรอกจำนวนเงินหรือกดปุ่มลัด (500k, 1M, 3.65M, 7.5M) เพื่อลดการพิมพ์เลขศูนย์ผิด',
      'แยกรายได้ประจำ (เงินเดือน) ออกจากรายได้พิเศษ และรายรับอื่น ๆ อัตโนมัติ',
      'ค้นหา กรองประเภท และเปลี่ยนหน้าทีละ 5 รายการด้วยปุ่ม ก่อนหน้า / ถัดไป',
    ],
  },
  {
    title: '3. รายจ่าย & งบประมาณ (Expenses)',
    to: '/expenses',
    icon: TrendingDown,
    tone: 'bg-rose-50 text-rose-600',
    points: [
      'การ์ด 3 หมวดหลัก: ค่าที่พัก (600,000), ชีวิตประจำวัน (2,500,000), เงินส่วนตัว (750,000) รวม 3,850,000 กีบ/เดือน',
      'สถานะสี: เขียว (ใช้น้อยกว่า 80%), เหลือง (80%–100%), แดง (เกินงบ)',
      'หากใช้จ่ายเกินงบ ระบบจะแจ้งเตือนให้ทราบ แต่ยังอนุญาตให้บันทึกข้อมูลจริงได้ตามปกติ',
    ],
  },
  {
    title: '4. หนี้สิน (Debt Tracker)',
    to: '/debt',
    icon: CreditCard,
    tone: 'bg-rose-50 text-rose-600',
    points: [
      'หนี้คงเหลือคำนวณจาก "หนี้เริ่มต้น 7,000,000 − ยอดชำระจริงทั้งหมด" เท่านั้น',
      'หากยังไม่มีประวัติ 2 งวดแรก (ครั้งละ 1,250,000) ระบบจะให้ระบุวันที่ชำระจริงทั้ง 2 ครั้งโดยไม่สมมติวันที่เอง',
      'เป้าหมายปลดหนี้: งวดละ 1,250,000 ถึง ก.พ. 2027 และงวดสุดท้าย 750,000 ใน มี.ค. 2027',
    ],
  },
  {
    title: '5. เงินออม (Savings Tracker)',
    to: '/savings',
    icon: PiggyBank,
    tone: 'bg-emerald-50 text-emerald-600',
    points: [
      'แบ่งเป็น "เงินเก็บทั่วไป" และ "เงินฉุกเฉิน" (เป้า 4,500,000 กีบ) โดยเงินฉุกเฉินนับรวมอยู่ในยอดรวมแล้ว',
      'เป้าหมายรวม: 30,000,000 กีบ ภายใน พ.ย. 2027 และ 32,750,000 กีบ ภายใน ธ.ค. 2027',
      'ใช้แท็บ "โอนระหว่างบัญชี" เพื่อย้ายเงินระหว่างบัญชีออม โดยไม่ถูกนับเป็นรายรับหรือรายจ่ายซ้ำ',
    ],
  },
  {
    title: '6. แผนรายเดือน (15 เดือน)',
    to: '/planner',
    icon: CalendarRange,
    tone: 'bg-amber-50 text-amber-600',
    points: [
      'แสดงแผน ต.ค. 2026 – ธ.ค. 2027 ทีละ 5 เดือน แยกค่า "ตามแผน" และ "เกิดขึ้นจริง" ชัดเจน',
      'เงินที่ยังไม่ได้จัดสรร 1,000,000 กีบ/เดือน มาจากการยกเลิกหมวดให้แม่ (ไม่ถูกบวกเข้าออม/หนี้อัตโนมัติ)',
      'กดปุ่มแก้ไขที่แต่ละเดือนเพื่อปรับตัวเลขตามแผนได้',
    ],
  },
  {
    title: '7. รายงาน (Reports)',
    to: '/reports',
    icon: FileBarChart2,
    tone: 'bg-slate-100 text-slate-700',
    points: [
      'ดูสรุปรายวัน รายสัปดาห์ รายเดือน และรายปี โดยเลือกวันที่อ้างอิง',
      'กด Export CSV หรือ Export Excel เพื่อดาวน์โหลดรายงานเปรียบเทียบ 15 เดือน',
    ],
  },
  {
    title: '8. ตั้งค่า & สำรองข้อมูล (Settings)',
    to: '/settings',
    icon: Settings,
    tone: 'bg-slate-100 text-slate-700',
    points: [
      'แก้ไขชื่อ-นามสกุลในโปรไฟล์ และตรวจสอบสถานะความปลอดภัย Supabase RLS',
      'ดาวน์โหลดไฟล์สำรองข้อมูลทั้งหมด (.json) เก็บไว้บนเครื่องได้ตลอดเวลา',
    ],
  },
];

const FAQS = [
  {
    q: 'ทำไมใช้จ่ายเกินงบแล้วระบบยังให้บันทึก?',
    a: 'ระบบออกแบบให้แจ้งเตือนด้วยแถบสีเหลือง/แดง แต่ไม่ปิดกั้นการบันทึก เพื่อให้ยอดเงินในระบบตรงกับเงินที่คุณจ่ายออกไปจริง',
  },
  {
    q: 'โอนเงินจาก "เงินเก็บทั่วไป" ไป "เงินฉุกเฉิน" ยอดเงินเก็บรวมจะเพิ่มไหม?',
    a: 'ไม่เพิ่มครับ ยอดเงินเก็บรวมทั้งหมดจะเท่าเดิม และไม่ถูกนับเป็นรายรับหรือรายจ่ายใหม่',
  },
  {
    q: 'เงิน 1,000,000 กีบที่ยกเลิกหมวดให้แม่หายไปไหน?',
    a: 'ถูกแยกเก็บไว้ในช่อง "เงินที่ยังไม่ได้จัดสรร" เดือนละ 1,000,000 กีบ โดยไม่ถูกนำไปบวกเป็นเงินออมหรือจ่ายหนี้โดยอัตโนมัติ',
  },
  {
    q: 'ข้อมูลหายไหมถ้ารีเฟรชหรือเปลี่ยนไปเปิดบนมือถือ?',
    a: 'ไม่หายครับ ข้อมูลทั้งหมดบันทึกบน Supabase Cloud เมื่อเข้าสู่ระบบด้วยอีเมลเดิมจากเครื่องไหนก็จะเห็นข้อมูลเดียวกันทันที',
  },
];

export const GuidePage: React.FC = () => {
  const [tab, setTab] = useState<GuideTab>('overview');

  return (
    <div className="space-y-6 max-w-5xl">
      <div>
        <div className="flex items-center gap-2.5">
          <div className="rounded-xl bg-blue-50 p-2 text-blue-600">
            <BookOpen className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">คู่มือการใช้งานระบบ</h1>
            <p className="text-sm text-slate-500">
              สรุปวิธีใช้งานและหลักการคำนวณของ My Personal Finance Tracker 2026–2027
            </p>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 rounded-2xl bg-white border border-slate-200 p-2 shadow-xs">
        {(
          [
            { id: 'overview', label: 'แผนการเงินหลัก' },
            { id: 'pages', label: 'วิธีใช้ทีละหน้า' },
            { id: 'mobile', label: 'การใช้บนมือถือ' },
            { id: 'faq', label: 'คำถามพบบ่อย (FAQ)' },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`rounded-xl px-4 py-2 text-xs sm:text-sm font-medium transition-colors ${
              tab === item.id
                ? 'bg-blue-600 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <div className="space-y-4">
          <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-xs space-y-4">
            <h2 className="text-base font-bold text-slate-900">โครงสร้างแผนการเงินปัจจุบัน (ต่อเดือน)</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="rounded-xl bg-blue-50 border border-blue-100 p-4">
                <p className="text-xs text-blue-700 font-medium">รายได้ประจำ</p>
                <p className="text-xl font-bold text-blue-800 mt-1">7,500,000 กีบ</p>
              </div>
              <div className="rounded-xl bg-rose-50 border border-rose-100 p-4">
                <p className="text-xs text-rose-700 font-medium">งบรายจ่ายรวม (ยกเลิกหมวดให้แม่แล้ว)</p>
                <p className="text-xl font-bold text-rose-800 mt-1">3,850,000 กีบ</p>
              </div>
              <div className="rounded-xl bg-emerald-50 border border-emerald-100 p-4">
                <p className="text-xs text-emerald-700 font-medium">เงินคงเหลือตามแผน</p>
                <p className="text-xl font-bold text-emerald-800 mt-1">3,650,000 กีบ</p>
              </div>
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2 text-sm text-slate-700">
              <p className="font-semibold text-slate-900">รายละเอียดงบรายจ่าย 3,850,000 กีบ:</p>
              <ul className="space-y-1.5 text-xs sm:text-sm">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>ค่าที่พัก (จ่ายเอง): <strong>600,000 กีบ</strong></span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>ค่าใช้จ่ายในชีวิตประจำวัน: <strong>2,500,000 กีบ</strong></span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>เงินส่วนตัว: <strong>750,000 กีบ</strong></span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>
                    เงินที่ยังไม่ได้จัดสรร (จากยกเลิกหมวดให้แม่): <strong>1,000,000 กีบ/เดือน</strong>
                  </span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      )}

      {tab === 'pages' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {PAGE_GUIDES.map((guide) => {
            const Icon = guide.icon;
            return (
              <div
                key={guide.title}
                className="rounded-2xl bg-white border border-slate-200 p-5 shadow-xs flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-center gap-3">
                    <div className={`rounded-xl p-2.5 ${guide.tone}`}>
                      <Icon className="w-5 h-5" />
                    </div>
                    <h3 className="font-bold text-slate-900">{guide.title}</h3>
                  </div>
                  <ul className="space-y-1.5 text-xs sm:text-sm text-slate-600 list-disc pl-5">
                    {guide.points.map((pt) => (
                      <li key={pt}>{pt}</li>
                    ))}
                  </ul>
                </div>
                <Link
                  to={guide.to}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:text-blue-700"
                >
                  ไปที่หน้านี้
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            );
          })}
        </div>
      )}

      {tab === 'mobile' && (
        <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-xs space-y-4">
          <div className="flex items-center gap-2.5 text-slate-900 font-bold">
            <Smartphone className="w-5 h-5 text-blue-600" />
            <h2>เคล็ดลับการใช้งานบนมือถือ</h2>
          </div>
          <ul className="space-y-2.5 text-sm text-slate-600 list-disc pl-5">
            <li>
              <strong>แถบเมนูลัดด้านล่าง:</strong> เข้าหน้า <em>ภาพรวม</em>, <em>รายรับ</em>, <em>รายจ่าย</em>,{' '}
              <em>ออมเงิน</em> ได้ด้วยมือเดียว และกดปุ่ม <strong>ทั้งหมด</strong> เพื่อเปิดเมนูอื่น ๆ
            </li>
            <li>
              <strong>ปุ่มลัดกรอกจำนวนเงิน:</strong> กดปุ่ม <code>20k</code>, <code>50k</code>,{' '}
              <code>100k</code>, <code>500k</code> แทนการพิมพ์เลขศูนย์หลายตัว และดูยอดมีคอมมาด้านบนช่องกรอก
            </li>
            <li>
              <strong>รายการแสดงเป็นการ์ดหน้าละ 5 รายการ:</strong> ไม่ต้องเลื่อนตารางซ้าย-ขวา กดปุ่ม{' '}
              <strong>ก่อนหน้า / ถัดไป</strong> เพื่อดูย้อนหลังได้สะดวก
            </li>
          </ul>
        </div>
      )}

      {tab === 'faq' && (
        <div className="space-y-3">
          {FAQS.map((item) => (
            <div key={item.q} className="rounded-2xl bg-white border border-slate-200 p-5 shadow-xs space-y-1.5">
              <div className="flex items-start gap-2 font-semibold text-slate-900 text-sm sm:text-base">
                <HelpCircle className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
                <span>{item.q}</span>
              </div>
              <p className="text-xs sm:text-sm text-slate-600 pl-7">{item.a}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
