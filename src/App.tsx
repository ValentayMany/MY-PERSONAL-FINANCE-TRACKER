import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { isSupabaseConfigured } from './lib/supabase';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ToastProvider } from './contexts/ToastContext';
import { SupabaseSetupScreen } from './components/SupabaseSetupScreen';
import { ErrorBoundary } from './components/ErrorBoundary';
import { PageLoader } from './components/PageState';
import { AppLayout } from './layouts/AppLayout';

const AuthPage = lazy(() => import('./pages/AuthPage').then((m) => ({ default: m.AuthPage })));
const DashboardPage = lazy(() =>
  import('./pages/DashboardPage').then((m) => ({ default: m.DashboardPage }))
);
const IncomePage = lazy(() => import('./pages/IncomePage').then((m) => ({ default: m.IncomePage })));
const ExpensePage = lazy(() => import('./pages/ExpensePage').then((m) => ({ default: m.ExpensePage })));
const DebtPage = lazy(() => import('./pages/DebtPage').then((m) => ({ default: m.DebtPage })));
const SavingsPage = lazy(() => import('./pages/SavingsPage').then((m) => ({ default: m.SavingsPage })));
const PlannerPage = lazy(() => import('./pages/PlannerPage').then((m) => ({ default: m.PlannerPage })));
const ReportsPage = lazy(() => import('./pages/ReportsPage').then((m) => ({ default: m.ReportsPage })));
const SettingsPage = lazy(() => import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage })));
const GuidePage = lazy(() => import('./pages/GuidePage').then((m) => ({ default: m.GuidePage })));

const AppContent: React.FC = () => {
  const { user, loading, setupError, retryBootstrap } = useAuth();

  if (!isSupabaseConfigured) {
    return <SupabaseSetupScreen />;
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="h-9 w-9 animate-spin rounded-full border-4 border-blue-600 border-t-transparent" />
      </div>
    );
  }

  if (!user) {
    return (
      <Suspense fallback={<PageLoader />}>
        <AuthPage />
      </Suspense>
    );
  }

  if (setupError) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="max-w-lg w-full rounded-2xl bg-white border border-rose-200 p-6 shadow-sm space-y-4">
          <h2 className="text-lg font-bold text-rose-700">ไม่สามารถเตรียมฐานข้อมูลใน Supabase ได้</h2>
          <p className="text-sm text-slate-600">{setupError}</p>
          <p className="text-xs text-slate-500">
            กรุณาตรวจสอบว่าคุณได้รันไฟล์{' '}
            <code className="bg-slate-100 px-1 py-0.5 rounded">
              supabase/migrations/001_initial_schema.sql
            </code>{' '}
            ใน Supabase SQL Editor แล้ว
          </p>
          <button
            type="button"
            onClick={() => void retryBootstrap()}
            className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
          >
            ลองใหม่อีกครั้ง
          </button>
        </div>
      </div>
    );
  }

  return (
    <BrowserRouter>
      <ErrorBoundary>
        <Suspense fallback={<PageLoader />}>
          <Routes>
            <Route element={<AppLayout />}>
              <Route path="/" element={<DashboardPage />} />
              <Route path="/income" element={<IncomePage />} />
              <Route path="/expenses" element={<ExpensePage />} />
              <Route path="/debt" element={<DebtPage />} />
              <Route path="/savings" element={<SavingsPage />} />
              <Route path="/planner" element={<PlannerPage />} />
              <Route path="/reports" element={<ReportsPage />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="/guide" element={<GuidePage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
        </Suspense>
      </ErrorBoundary>
    </BrowserRouter>
  );
};

export function App() {
  return (
    <ErrorBoundary>
      <ToastProvider>
        <AuthProvider>
          <AppContent />
        </AuthProvider>
      </ToastProvider>
    </ErrorBoundary>
  );
}

export default App;
