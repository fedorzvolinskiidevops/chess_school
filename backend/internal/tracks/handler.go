package tracks

import (
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"

	"github.com/go-chi/chi/v5"

	"github.com/zvolinskiypvzozon/chess_school/backend/internal/auth"
)

type Handler struct {
	service *Service
	logger  *slog.Logger
}

func NewHandler(service *Service, logger *slog.Logger) *Handler {
	return &Handler{service: service, logger: logger}
}

func (h *Handler) fail(w http.ResponseWriter, err error) {
	if errors.Is(err, ErrNotFound) {
		writeError(w, http.StatusNotFound, "not found")
		return
	}
	h.logger.Error("tracks internal error", slog.Any("error", err))
	writeError(w, http.StatusInternalServerError, "internal error")
}

func writeError(w http.ResponseWriter, code int, message string) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(code)
	_ = json.NewEncoder(w).Encode(map[string]string{"error": message})
}

func writeJSON(w http.ResponseWriter, code int, body any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(code)
	_ = json.NewEncoder(w).Encode(body)
}

func (h *Handler) ListTracks(w http.ResponseWriter, r *http.Request) {
	onlyPublished := true
	if _, ok := auth.UserFrom(r.Context()); ok {
		onlyPublished = false
	}
	list, err := h.service.Tracks(r.Context(), onlyPublished)
	if err != nil {
		h.fail(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"tracks": list})
}

func (h *Handler) GetTrack(w http.ResponseWriter, r *http.Request) {
	slug := chi.URLParam(r, "slug")
	onlyPublished := true
	if _, ok := auth.UserFrom(r.Context()); ok {
		onlyPublished = false
	}
	track, courses, err := h.service.TrackBySlug(r.Context(), slug, onlyPublished)
	if err != nil {
		h.fail(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"track": track, "courses": courses})
}
