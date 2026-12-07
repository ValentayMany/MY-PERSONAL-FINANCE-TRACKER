import React from 'react';
import { Database, KeyRound, FileCode2, ShieldCheck } from 'lucide-react';

export const SupabaseSetupScreen: React.FC = () => {
  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="max-w-2xl w-full rounded-3xl bg-white border border-slate-200 shadow-sm p-6 sm:p-8">
        <div className="flex items-center gap-3">
          <div className="rounded-2xl bg-blue-50 p-3 text-blue-600">
            <Database className="w-7 h-7" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
              My Personal Finance Tracker 2026–2027
            </h1>
            <p className="text-sm text-slate-500">
              จำเป็นต้องเชื่อมต่อ Supabase เพื่อจัดเก็บข้อมูลจริงบน Cloud
            </p>
          </div>
        </div>

        <div className="mt-6 rounded-2xl bg-amber-50 border border-amber-200 p-4 text-sm text-amber-900">
          <strong>ยังไม่ได้ตั้งค่า Supabase Environment Variables:</strong> ระบบจะไม่แสดงข้อมูลจำลองแทนการเชื่อมต่อจริง
          กรุณาทำตามขั้นตอนด้านล่างเพื่อเริ่มใช้งาน
        </div>

        <div className="mt-6 space-y-4 text-sm text-slate-700">
          <div className="flex gap-3 items-start rounded-2xl border border-slate-200 p-4">
            <KeyRound className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-slate-900">1. ตั้งค่าไฟล์ .env</p>
              <p className="mt-1 text-slate-600">
                เปิดไฟล์ <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">.env</code> ที่ Root ของโปรเจกต์
                แล้วใส่ค่าจาก Supabase Project Settings → API:
              </p>
              <pre className="mt-2 rounded-xl bg-slate-900 text-slate-100 p-3 text-xs overflow-x-auto">
{`VITE_SUPABASE_URL=https://YOUR_PROJECT_ID.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY`}
              </pre>
            </div>
          </div>

          <div className="flex gap-3 items-start rounded-2xl border border-slate-200 p-4">
            <FileCode2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-slate-900">2. รัน SQL Migration ใน Supabase</p>
              <p className="mt-1 text-slate-600">
                คัดลอกไฟล์{' '}
                <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">
                  supabase/migrations/001_initial_schema.sql
                </code>{' '}
                ไปวางและกด Run ใน Supabase SQL Editor เพื่อสร้างตาราง, Triggers และ Row Level Security (RLS)
              </p>
            </div>
          </div>

          <div className="flex gap-3 items-start rounded-2xl border border-slate-200 p-4">
            <ShieldCheck className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-slate-900">3. รีสตาร์ท Dev Server</p>
              <p className="mt-1 text-slate-600">
                รัน <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">npm run dev</code> ใหม่อีกครั้ง
                แล้วสมัครสมาชิกหรือเข้าสู่ระบบได้เลย (ห้ามใส่ Service Role Key ลงใน Frontend)
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
