import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from './components/auth/ProtectedRoute';
import { AppShell } from './components/layout/AppShell';
import { NAV_ITEMS } from './config/navigation';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import { DashboardPage } from './pages/DashboardPage';
import { GoalsPage } from './pages/GoalsPage';
import { HabitsPage } from './pages/HabitsPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { AiAssistantPage } from './pages/AiAssistantPage';
import { LoginPage } from './pages/LoginPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { PlaceholderPage } from './pages/PlaceholderPage';
import { PlannerPage } from './pages/PlannerPage';
import { RegisterPage } from './pages/RegisterPage';
import { SecondBrainPage } from './pages/SecondBrainPage';
import { SettingsPage } from './pages/SettingsPage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
    },
  },
});

function renderRoutePage(path: string, label: string) {
  if (path === '/') return <DashboardPage />;
  if (path === '/planner') return <PlannerPage />;
  if (path === '/goals') return <GoalsPage />;
  if (path === '/habits') return <HabitsPage />;
  if (path === '/second-brain') return <SecondBrainPage />;
  if (path === '/ai-assistant') return <AiAssistantPage />;
  if (path === '/analytics') return <AnalyticsPage />;
  if (path === '/settings') return <SettingsPage />;
  return <PlaceholderPage title={label} />;
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <AuthProvider>
          <ToastProvider>
            <BrowserRouter>
              <Routes>
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />

                <Route element={<ProtectedRoute />}>
                  <Route element={<AppShell />}>
                    {NAV_ITEMS.map((item) => (
                      <Route
                        key={item.path}
                        path={item.path}
                        element={renderRoutePage(item.path, item.label)}
                      />
                    ))}
                    <Route path="/assistant" element={<AiAssistantPage />} />
                    <Route path="/notifications" element={<NotificationsPage />} />
                  </Route>
                </Route>

                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </BrowserRouter>
          </ToastProvider>
        </AuthProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}
