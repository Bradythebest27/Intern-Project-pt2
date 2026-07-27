import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { AppShell } from './components/layout/AppShell'
import { PageLoading } from './components/ui/Feedback'

const OverviewPage = lazy(() => import('./pages/OverviewPage'))
const ScoresPage = lazy(() => import('./pages/ScoresPage'))
const RegimesPage = lazy(() => import('./pages/RegimesPage'))
const EventsPage = lazy(() => import('./pages/EventsPage'))
const DerivativesPage = lazy(() => import('./pages/DerivativesPage'))
const BudgetPage = lazy(() => import('./pages/BudgetPage'))
const ValuationPage = lazy(() => import('./pages/ValuationPage'))
const CustomResearchPage = lazy(() => import('./pages/CustomResearchPage'))
const ScenarioPage = lazy(() => import('./pages/ScenarioPage'))
const DataQualityPage = lazy(() => import('./pages/DataQualityPage'))
const MemoPage = lazy(() => import('./pages/MemoPage'))
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'))

export default function App() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route
          path="/overview"
          element={
            <Suspense fallback={<PageLoading />}>
              <OverviewPage />
            </Suspense>
          }
        />
        <Route path="/" element={<Navigate to="/overview" replace />} />
        <Route
          path="/scores"
          element={
            <Suspense fallback={<PageLoading />}>
              <ScoresPage />
            </Suspense>
          }
        />
        <Route
          path="/regimes"
          element={
            <Suspense fallback={<PageLoading />}>
              <RegimesPage />
            </Suspense>
          }
        />
        <Route
          path="/events"
          element={
            <Suspense fallback={<PageLoading />}>
              <EventsPage />
            </Suspense>
          }
        />
        <Route
          path="/derivatives"
          element={
            <Suspense fallback={<PageLoading />}>
              <DerivativesPage />
            </Suspense>
          }
        />
        <Route
          path="/budget-backlog"
          element={
            <Suspense fallback={<PageLoading />}>
              <BudgetPage />
            </Suspense>
          }
        />
        <Route
          path="/valuation"
          element={
            <Suspense fallback={<PageLoading />}>
              <ValuationPage />
            </Suspense>
          }
        />
        <Route
          path="/custom-research"
          element={
            <Suspense fallback={<PageLoading />}>
              <CustomResearchPage />
            </Suspense>
          }
        />
        <Route
          path="/scenarios"
          element={
            <Suspense fallback={<PageLoading />}>
              <ScenarioPage />
            </Suspense>
          }
        />
        <Route
          path="/data-quality"
          element={
            <Suspense fallback={<PageLoading />}>
              <DataQualityPage />
            </Suspense>
          }
        />
        <Route
          path="/memo"
          element={
            <Suspense fallback={<PageLoading />}>
              <MemoPage />
            </Suspense>
          }
        />
        <Route
          path="*"
          element={
            <Suspense fallback={<PageLoading />}>
              <NotFoundPage />
            </Suspense>
          }
        />
      </Route>
    </Routes>
  )
}
