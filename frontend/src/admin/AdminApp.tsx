import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import Layout from './components/Layout'
import { Loading } from './components/ui'
import { AuthProvider, useAuth } from './lib/auth'
import { PulseProvider } from './lib/pulse'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import Submissions from './pages/Submissions'
import SubmissionDetail from './pages/SubmissionDetail'
import IndividualFeedback from './pages/IndividualFeedback'
import Analytics from './pages/Analytics'
import CategoryAnalysis from './pages/CategoryAnalysis'
import GovernmentAnalysis from './pages/GovernmentAnalysis'
import AgeAnalysis from './pages/AgeAnalysis'
import WrittenFeedback from './pages/WrittenFeedback'
import Reports from './pages/Reports'
import Questions from './pages/Questions'
import Tablets from './pages/Tablets'
import QrFeedback from './pages/QrFeedback'
import SettingsPage from './pages/Settings'

function Protected() {
  const { user, loading } = useAuth()
  const loc = useLocation()
  if (loading) return <Loading label="Checking your session…" />
  if (!user) return <Navigate to="/admin/login" replace state={{ from: loc.pathname + loc.search }} />
  return <PulseProvider><Layout /></PulseProvider>
}

export default function AdminApp() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="login" element={<Login />} />
        <Route element={<Protected />}>
          <Route index element={<Navigate to="dashboard" replace />} />
          <Route path="dashboard" element={<Dashboard />} />
          <Route path="submissions" element={<Submissions />} />
          <Route path="submissions/:id" element={<SubmissionDetail />} />
          <Route path="individual" element={<IndividualFeedback />} />
          <Route path="analytics" element={<Analytics />} />
          <Route path="public" element={<CategoryAnalysis category="public" />} />
          <Route path="government" element={<GovernmentAnalysis />} />
          <Route path="age-groups" element={<AgeAnalysis />} />
          <Route path="written-feedback" element={<WrittenFeedback />} />
          <Route path="reports" element={<Reports />} />
          <Route path="questions" element={<Questions />} />
          <Route path="tablets" element={<Tablets />} />
          <Route path="qr" element={<QrFeedback />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="dashboard" replace />} />
        </Route>
      </Routes>
    </AuthProvider>
  )
}
