import { Suspense, lazy } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import DashboardLayout from '../layouts/DashboardLayout.tsx';
import GeneratePage from '../features/generate/pages/GeneratePage.tsx';

// Code-splitting por rota (exceto a tela padrão Gerar, que carrega junto com o app).
const LibraryPage = lazy(() => import('../features/library/pages/LibraryPage.tsx'));
const DashboardPage = lazy(() => import('../features/dashboard/pages/DashboardPage.tsx'));
const ProjectsPage = lazy(() => import('../features/projects/pages/ProjectsPage.tsx'));
const ProjectWorkspacePage = lazy(() => import('../features/projects/pages/ProjectWorkspacePage.tsx'));
const JobsPage = lazy(() => import('../features/jobs/pages/JobsPage.tsx'));
const EnginePage = lazy(() => import('../features/engine/pages/EnginePage.tsx'));
const SettingsPage = lazy(() => import('../features/settings/pages/SettingsPage.tsx'));
const EditorPage = lazy(() => import('../features/editor/pages/EditorPage.tsx'));
const EditorWorkspacePage = lazy(() => import('../features/editor/pages/EditorWorkspacePage.tsx'));
const NotFoundPage = lazy(() => import('../pages/NotFoundPage.tsx'));

function PageFallback() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center" role="status" aria-label="Carregando">
      <span className="size-7 animate-spin rounded-full border-2 border-primary border-t-transparent" />
    </div>
  );
}

export default function AppRoutes() {
  return (
    <Suspense fallback={<PageFallback />}>
      <Routes>
        <Route element={<DashboardLayout />}>
          <Route index element={<Navigate to="/generate" replace />} />
          <Route path="/generate" element={<GeneratePage />} />
          <Route path="/editor" element={<EditorPage />} />
          <Route path="/editor/:editorProjectId" element={<EditorWorkspacePage />} />
          <Route path="/library" element={<LibraryPage />} />
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/projects" element={<ProjectsPage />} />
          <Route path="/projects/:projectId" element={<ProjectWorkspacePage />} />
          <Route path="/jobs" element={<JobsPage />} />
          <Route path="/engine" element={<EnginePage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
