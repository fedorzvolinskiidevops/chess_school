import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import './index.css'
import App from './App.tsx'
import { CoursePage } from './pages/CoursePage.tsx'
import { LessonPage } from './pages/LessonPage.tsx'
import { PublicLayout } from './pages/PublicLayout.tsx'
import { AdminLayout, LoginPage as AdminLoginPage } from './pages/AdminShell.tsx'
import { AdminCoursesPage } from './pages/AdminCoursesPage.tsx'
import { AdminCoursePage } from './pages/AdminCoursePage.tsx'
import { LoginPage, RegisterPage, ProfilePage } from './pages/AuthPages.tsx'
import { BookingPage } from './pages/BookingPage.tsx'
import { AdminSlotsPage } from './pages/AdminSlotsPage.tsx'
import { PuzzlesPage } from './pages/PuzzlesPage.tsx'
import { PuzzlePage } from './pages/PuzzlePage.tsx'
import { PuzzleSetsPage } from './pages/PuzzleSetsPage.tsx'
import { AdminPuzzlesPage } from './pages/AdminPuzzlesPage.tsx'
import { AdminBannersPage } from './pages/AdminBannersPage.tsx'
import { SupportPage } from './pages/SupportPage.tsx'
import { TracksPage } from './pages/TracksPage.tsx'
import { TrackPage } from './pages/TrackPage.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <Routes>
        <Route element={<PublicLayout />}>
          <Route path="/" element={<App />} />
          <Route path="/tracks" element={<TracksPage />} />
          <Route path="/tracks/:slug" element={<TrackPage />} />
          <Route path="/course/:slug" element={<CoursePage />} />
          <Route path="/course/:slug/lesson/:lessonSlug" element={<LessonPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/booking" element={<BookingPage />} />
          <Route path="/puzzles" element={<PuzzlesPage />} />
          <Route path="/puzzles/:id" element={<PuzzlePage />} />
          <Route path="/sets" element={<PuzzleSetsPage />} />
          <Route path="/support" element={<SupportPage />} />
        </Route>
        <Route path="/admin/login" element={<AdminLoginPage />} />
        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<AdminCoursesPage />} />
          <Route path="courses/new" element={<AdminCoursePage />} />
          <Route path="courses/:slug" element={<AdminCoursePage />} />
          <Route path="slots" element={<AdminSlotsPage />} />
          <Route path="puzzles" element={<AdminPuzzlesPage />} />
          <Route path="banners" element={<AdminBannersPage />} />
        </Route>
        <Route path="*" element={<p className="state state-error">Страница не найдена</p>} />
      </Routes>
    </BrowserRouter>
  </StrictMode>,
)
