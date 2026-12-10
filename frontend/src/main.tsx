import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import './index.css'
import App from './App.tsx'
import { CoursePage } from './pages/CoursePage.tsx'
import { LessonPage } from './pages/LessonPage.tsx'
import { PublicLayout } from './pages/PublicLayout.tsx'
import { AdminLayout, LoginPage } from './pages/AdminShell.tsx'
import { AdminCoursesPage } from './pages/AdminCoursesPage.tsx'
import { AdminCoursePage } from './pages/AdminCoursePage.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <Routes>
        <Route element={<PublicLayout />}>
          <Route path="/" element={<App />} />
          <Route path="/course/:slug" element={<CoursePage />} />
          <Route path="/course/:slug/lesson/:lessonSlug" element={<LessonPage />} />
        </Route>
        <Route path="/admin/login" element={<LoginPage />} />
        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<AdminCoursesPage />} />
          <Route path="courses/new" element={<AdminCoursePage />} />
          <Route path="courses/:slug" element={<AdminCoursePage />} />
        </Route>
        <Route path="*" element={<p className="state state-error">Страница не найдена</p>} />
      </Routes>
    </BrowserRouter>
  </StrictMode>,
)
