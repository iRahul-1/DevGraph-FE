import { Suspense, lazy } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './hooks/useAuth.jsx'
import { AppLayout } from './components/AppLayout.jsx'
import { ProtectedRoute, PublicOnlyRoute } from './routes/ProtectedRoute.jsx'
import { LoginPage } from './features/auth/LoginPage.jsx'
import { RegisterPage } from './features/auth/RegisterPage.jsx'
import { OnboardingPage } from './features/onboarding/OnboardingPage.jsx'
import { DashboardPage } from './features/dashboard/DashboardPage.jsx'
import { SkillsPage } from './features/skills/SkillsPage.jsx'
import { SkillDetailPage } from './features/skills/SkillDetailPage.jsx'
import { RolesPage } from './features/roles/RolesPage.jsx'
import { RoleDetailPage } from './features/roles/RoleDetailPage.jsx'
import { LearningPathPage } from './features/learningPath/LearningPathPage.jsx'
import { NotFoundPage } from './features/NotFoundPage.jsx'
import { Skeleton } from './components/ui.jsx'

// The force-graph renderer is roughly two thirds of the bundle and only two routes need it,
// so both are split out. Everything else is eagerly loaded.
const GraphPage = lazy(() =>
  import('./features/graph/GraphPage.jsx').then((m) => ({ default: m.GraphPage })),
)
const RoleSkillTreePage = lazy(() =>
  import('./features/roles/RoleSkillTreePage.jsx').then((m) => ({ default: m.RoleSkillTreePage })),
)

const GraphFallback = () => (
  <div className="space-y-4">
    <Skeleton className="h-8 w-72" />
    <Skeleton className="h-[560px] w-full" />
  </div>
)

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route element={<PublicOnlyRoute />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
        </Route>

        <Route element={<ProtectedRoute />}>
          {/* Onboarding sits outside the app shell: it is a focused, single-purpose flow. */}
          <Route path="/onboarding" element={<OnboardingPage />} />
          <Route element={<AppLayout />}>
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/skills" element={<SkillsPage />} />
            <Route path="/skills/:skillId" element={<SkillDetailPage />} />
            <Route path="/roles" element={<RolesPage />} />
            <Route path="/roles/:roleId" element={<RoleDetailPage />} />
            <Route
              path="/roles/:roleId/skill-tree"
              element={
                <Suspense fallback={<GraphFallback />}>
                  <RoleSkillTreePage />
                </Suspense>
              }
            />
            <Route
              path="/graph"
              element={
                <Suspense fallback={<GraphFallback />}>
                  <GraphPage />
                </Suspense>
              }
            />
            <Route path="/learning-path" element={<LearningPathPage />} />
          </Route>
        </Route>

        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </AuthProvider>
  )
}
