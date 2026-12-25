import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes, useLocation, type Location } from 'react-router-dom';
import { useAuth } from './contexts/AuthContext';
import { AppShell } from './components/layout/AppShell';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { LandingPage } from './pages/LandingPage';

const PrivacyPage = lazy(() => import('./pages/LegalPage').then((m) => ({ default: m.PrivacyPage })));
const AccessibilityPage = lazy(() => import('./pages/LegalPage').then((m) => ({ default: m.AccessibilityPage })));
const TermsPage = lazy(() => import('./pages/LegalPage').then((m) => ({ default: m.TermsPage })));
// Páginas carregadas sob demanda: reduz o bundle inicial
const DashboardPage = lazy(() => import('./pages/DashboardPage').then((m) => ({ default: m.DashboardPage })));
const VillagePage = lazy(() => import('./pages/VillagePage').then((m) => ({ default: m.VillagePage })));
const TransactionsPage = lazy(() => import('./pages/TransactionsPage').then((m) => ({ default: m.TransactionsPage })));
const PlanningPage = lazy(() => import('./pages/PlanningPage').then((m) => ({ default: m.PlanningPage })));
const PortfolioPage = lazy(() => import('./pages/PortfolioPage').then((m) => ({ default: m.PortfolioPage })));
const GoalsPage = lazy(() => import('./pages/GoalsPage').then((m) => ({ default: m.GoalsPage })));
const ReportsPage = lazy(() => import('./pages/ReportsPage').then((m) => ({ default: m.ReportsPage })));
const SettingsPage = lazy(() => import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage })));
const ChatPage = lazy(() => import('./pages/ChatPage').then((m) => ({ default: m.ChatPage })));

function PageFallback() {
  return <div className="skeleton h-64" aria-busy="true" aria-label="Carregando" />;
}

function Protected({ children }: { children: React.ReactNode }) {
  const { status } = useAuth();
  const location = useLocation();
  if (status === 'checking') return <PageFallback />;
  if (status === 'out') return <Navigate to="/login" replace state={{ from: location }} />;
  return <>{children}</>;
}

function PublicOnly({ children }: { children: React.ReactNode }) {
  const { status } = useAuth();
  const from = (useLocation().state as { from?: Location } | null)?.from;
  if (status === 'checking') return <PageFallback />;
  // volta para onde a pessoa estava quando a sessão terminou
  if (status === 'in') return <Navigate to={from ?? '/app'} replace />;
  return <>{children}</>;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={<PublicOnly><LoginPage /></PublicOnly>} />
      <Route path="/register" element={<PublicOnly><RegisterPage /></PublicOnly>} />
      <Route path="/privacidade" element={<Suspense fallback={<PageFallback />}><PrivacyPage /></Suspense>} />
      <Route path="/termos" element={<Suspense fallback={<PageFallback />}><TermsPage /></Suspense>} />
      <Route path="/acessibilidade" element={<Suspense fallback={<PageFallback />}><AccessibilityPage /></Suspense>} />
      <Route path="/app" element={<Protected><AppShell /></Protected>}>
        <Route index element={<Suspense fallback={<PageFallback />}><DashboardPage /></Suspense>} />
        <Route path="village" element={<Suspense fallback={<PageFallback />}><VillagePage /></Suspense>} />
        <Route path="chat" element={<Suspense fallback={<PageFallback />}><ChatPage /></Suspense>} />
        <Route path="transactions" element={<Suspense fallback={<PageFallback />}><TransactionsPage /></Suspense>} />
        <Route path="planning" element={<Suspense fallback={<PageFallback />}><PlanningPage /></Suspense>} />
        <Route path="portfolio" element={<Suspense fallback={<PageFallback />}><PortfolioPage /></Suspense>} />
        <Route path="goals" element={<Suspense fallback={<PageFallback />}><GoalsPage /></Suspense>} />
        <Route path="reports" element={<Suspense fallback={<PageFallback />}><ReportsPage /></Suspense>} />
        <Route path="settings" element={<Suspense fallback={<PageFallback />}><SettingsPage /></Suspense>} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
