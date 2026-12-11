package server

import (
	"encoding/json"
	"log/slog"
	"net/http"

	"github.com/go-chi/chi/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/zvolinskiypvzozon/chess_school/backend/internal/auth"
	"github.com/zvolinskiypvzozon/chess_school/backend/internal/banner"
	"github.com/zvolinskiypvzozon/chess_school/backend/internal/booking"
	"github.com/zvolinskiypvzozon/chess_school/backend/internal/courses"
	"github.com/zvolinskiypvzozon/chess_school/backend/internal/notify"
	"github.com/zvolinskiypvzozon/chess_school/backend/internal/puzzle"
	"github.com/zvolinskiypvzozon/chess_school/backend/internal/progress"
	"github.com/zvolinskiypvzozon/chess_school/backend/internal/tracks"
)

func New(logger *slog.Logger, pool *pgxpool.Pool, jwtSecret string) http.Handler {
	r := chi.NewRouter()
	r.Use(Logger(logger))
	r.Use(Recoverer(logger))

	r.Get("/healthz", handleHealthz)
	r.Get("/readyz", readyHandler(pool))

	if pool != nil {
		repo := auth.NewRepository(pool)
		service := auth.NewService(repo, jwtSecret)
		handler := auth.NewHandler(service, logger)

		coursesRepo := courses.NewRepository(pool)
		coursesService := courses.NewService(coursesRepo)
		coursesHandler := courses.NewHandler(coursesService, logger)

		progressRepo := progress.NewRepository(pool)
		progressService := progress.NewService(progressRepo)
		progressHandler := progress.NewHandler(progressService, logger)

	bookingRepo := booking.NewRepository(pool)
	bookingService := booking.NewService(bookingRepo, notify.NewStub(logger))
	bookingHandler := booking.NewHandler(bookingService, logger)

	puzzleRepo := puzzle.NewRepository(pool)
	puzzleService := puzzle.NewService(puzzleRepo)
	puzzleHandler := puzzle.NewHandler(puzzleService, logger)

		bannerRepo := banner.NewRepository(pool)
		bannerService := banner.NewService(bannerRepo)
		bannerHandler := banner.NewHandler(bannerService, logger)

		tracksRepo := tracks.NewRepository(pool)
		tracksService := tracks.NewService(tracksRepo, logger)
		tracksHandler := tracks.NewHandler(tracksService, logger)

		r.Route("/api/v1", func(r chi.Router) {
			r.Post("/auth/register", handler.Register)
			r.Post("/auth/login", handler.Login)
			r.Post("/auth/refresh", handler.Refresh)
			r.Post("/auth/logout", handler.Logout)

			r.Group(func(r chi.Router) {
				r.Use(auth.OptionalAuth(service))
				r.Get("/tracks", tracksHandler.ListTracks)
				r.Get("/tracks/{slug}", tracksHandler.GetTrack)
				r.Get("/courses", coursesHandler.ListCourses)
				r.Get("/courses/{slug}", coursesHandler.GetCourse)
				r.Get("/courses/{slug}/lessons/{lessonSlug}", coursesHandler.GetLesson)
				r.Get("/puzzles", puzzleHandler.ListPuzzles)
				r.Get("/puzzles/{puzzleID}", puzzleHandler.GetPuzzle)
				r.Post("/puzzles/{puzzleID}/check", puzzleHandler.CheckPuzzle)
				r.Get("/puzzle-sets", puzzleHandler.ListSets)
				r.Get("/puzzle-sets/{setID}", puzzleHandler.GetSet)
				r.Get("/banners/slot", bannerHandler.GetSlot)
				r.Post("/banners/{bannerID}/click", bannerHandler.RegisterClick)
			})

			r.Group(func(r chi.Router) {
				r.Use(auth.Authenticator(service))
				r.Get("/me", handleMe)
				r.Get("/progress", progressHandler.MyProgress)
				r.Get("/lessons/{lessonID}/progress", progressHandler.GetLessonProgress)
				r.Put("/lessons/{lessonID}/progress", progressHandler.UpsertLessonProgress)

				r.Get("/bookings", bookingHandler.MyBookings)
				r.Get("/slots", bookingHandler.ListSlots)
				r.Get("/puzzles/me/stats", puzzleHandler.MyStats)
				r.Get("/puzzles/me/sets", puzzleHandler.MySetProgress)
				r.Post("/puzzles/{puzzleID}/attempt", puzzleHandler.SubmitAttempt)
				r.Post("/slots/{slotID}/book", bookingHandler.BookSlot)
				r.Post("/bookings/{bookingID}/confirm", bookingHandler.ConfirmBooking)
				r.Post("/bookings/{bookingID}/cancel", bookingHandler.CancelBooking)
				r.Group(func(r chi.Router) {
					r.Use(auth.RequireRoles("teacher", "admin"))
					r.Post("/slots", bookingHandler.CreateSlot)
					r.Delete("/slots/{slotID}", bookingHandler.DeleteSlot)
				})
				r.Group(func(r chi.Router) {
					r.Use(auth.RequireRoles("teacher", "admin"))
					r.Post("/admin/courses", coursesHandler.CreateCourse)
					r.Put("/admin/courses/{id}", coursesHandler.UpdateCourse)
					r.Delete("/admin/courses/{id}", coursesHandler.DeleteCourse)
					r.Post("/admin/courses/{id}/lessons", coursesHandler.CreateLesson)
					r.Put("/admin/lessons/{lessonID}", coursesHandler.UpdateLesson)
					r.Delete("/admin/lessons/{lessonID}", coursesHandler.DeleteLesson)
				})
				r.Group(func(r chi.Router) {
					r.Use(auth.RequireRoles("teacher", "admin"))
					r.Post("/admin/puzzles", puzzleHandler.CreatePuzzle)
					r.Get("/admin/puzzles/{id}", puzzleHandler.AdminGetPuzzle)
					r.Put("/admin/puzzles/{id}", puzzleHandler.UpdatePuzzle)
					r.Delete("/admin/puzzles/{id}", puzzleHandler.DeletePuzzle)
					r.Post("/admin/puzzles/import-lichess", puzzleHandler.ImportLichess)
					r.Post("/admin/puzzles/{id}/assign", puzzleHandler.AssignPuzzle)
					r.Post("/admin/puzzle-sets", puzzleHandler.CreateSet)
					r.Put("/admin/puzzle-sets/{setID}", puzzleHandler.UpdateSet)
					r.Delete("/admin/puzzle-sets/{setID}", puzzleHandler.DeleteSet)
				})
				r.Group(func(r chi.Router) {
					r.Use(auth.RequireRoles("admin"))
					r.Get("/admin/banners", bannerHandler.ListBanners)
					r.Post("/admin/banners", bannerHandler.CreateBanner)
					r.Put("/admin/banners/{id}", bannerHandler.UpdateBanner)
					r.Delete("/admin/banners/{id}", bannerHandler.DeleteBanner)
				})
				r.Group(func(r chi.Router) {
					r.Use(auth.RequireRoles("admin"))
					r.Get("/admin/ping", handleAdminPing)
				})
			})
		})
	}

	return r
}

func handleHealthz(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
}

func readyHandler(pool *pgxpool.Pool) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if pool == nil {
			writeJSON(w, http.StatusServiceUnavailable, map[string]string{"status": "db not connected"})
			return
		}
		if err := pool.Ping(r.Context()); err != nil {
			writeJSON(w, http.StatusServiceUnavailable, map[string]string{"status": "db down"})
			return
		}
		writeJSON(w, http.StatusOK, map[string]string{"status": "ready"})
	}
}

func handleMe(w http.ResponseWriter, r *http.Request) {
	u, ok := auth.UserFrom(r.Context())
	if !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "unauthorized"})
		return
	}
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusOK)
	_ = json.NewEncoder(w).Encode(map[string]string{"id": u.ID, "email": u.Email, "role": u.Role})
}

func handleAdminPing(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, map[string]string{"status": "admin ok"})
}

func writeJSON(w http.ResponseWriter, code int, body map[string]string) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(code)
	_ = json.NewEncoder(w).Encode(body)
}
