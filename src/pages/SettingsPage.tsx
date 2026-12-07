import React, { useState } from 'react';
import { ShieldCheck, Download, User, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { useFinanceData } from '../hooks/useFinanceData';
import { updateProfileName } from '../services/financeService';
import { getTodayISO } from '../utils/format';
import { PageError, PageLoader } from '../components/PageState';

export const SettingsPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const { data, loading, error, refresh } = useFinanceData();
  const [editedFullName, setEditedFullName] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const fullName = editedFullName ?? data.profile?.full_name ?? '';

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || saving) return;
    setSaving(true);
    try {
      await updateProfileName(user.id, fullName);
      showToast('บันทึกข้อมูลโปรไฟล์เรียบร้อยแล้ว');
      setEditedFullName(null);
      await refresh();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'ไม่สามารถบันทึกโปรไฟล์ได้', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleBackupJSON = () => {
    const payload = {
      exported_at: new Date().toISOString(),
      user_email: user?.email,
      data,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `finance-backup-${getTodayISO()}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('สำรองข้อมูลไฟล์ JSON เรียบร้อยแล้ว');
  };

  if (loading) {
    return <PageLoader label="กำลังโหลดการตั้งค่า..." />;
  }

  if (error) {
    return <PageError message={error} onRetry={() => void refresh()} />;
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">ตั้งค่า (Settings)</h1>
        <p className="text-sm text-slate-500">จัดการโปรไฟล์ การเชื่อมต่อฐานข้อมูล และการสำรองข้อมูล</p>
      </div>

      {/* Profile */}
      <form
        onSubmit={handleSaveProfile}
        className="rounded-2xl bg-white border border-slate-200 p-6 shadow-xs space-y-4"
      >
        <div className="flex items-center gap-2 text-slate-900 font-semibold">
          <User className="w-5 h-5 text-blue-600" />
          <h2>ข้อมูลบัญชีผู้ใช้</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">อีเมล</label>
            <input
              type="email"
              disabled
              value={user?.email ?? ''}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-500"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">ชื่อ-นามสกุล</label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setEditedFullName(e.target.value)}
              placeholder="ระบุชื่อของคุณ"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
        >
          {saving ? 'กำลังบันทึก...' : 'บันทึกโปรไฟล์'}
        </button>
      </form>

      {/* Security & Backup */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="rounded-2xl bg-white border border-slate-200 p-6 shadow-xs space-y-3">
          <div className="flex items-center gap-2 text-emerald-700 font-semibold">
            <ShieldCheck className="w-5 h-5" />
            <h2>ความปลอดภัย & Supabase RLS</h2>
          </div>
          <ul className="space-y-2 text-sm text-slate-600">
            <li className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              จัดเก็บข้อมูลบน Supabase PostgreSQL Cloud
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              เปิดใช้งาน Row Level Security (RLS) ด้วย auth.uid() ทุกตาราง
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              ใช้ Supabase Anon Key เท่านั้น (ไม่มี Service Role Key ใน Frontend)
            </li>
          </ul>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-6 shadow-xs space-y-3">
          <div className="flex items-center gap-2 text-slate-900 font-semibold">
            <Download className="w-5 h-5 text-blue-600" />
            <h2>สำรองข้อมูล (Backup)</h2>
          </div>
          <p className="text-sm text-slate-600">
            ดาวน์โหลดข้อมูลรายรับ รายจ่าย หนี้สิน เงินออม และแผนรายเดือนทั้งหมดของคุณเป็นไฟล์ JSON
          </p>
          <button
            type="button"
            onClick={handleBackupJSON}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <Download className="w-4 h-4" />
            ดาวน์โหลดไฟล์สำรอง (.json)
          </button>
        </div>
      </div>
    </div>
  );
};
