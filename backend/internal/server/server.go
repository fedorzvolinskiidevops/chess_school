package server

import (
	"encoding/json"
	"log/slog"
	"net/http"

	"github.com/go-chi/chi/v5"
)

func New(logger *slog.Logger) http.Handler {
	r := chi.NewRouter()
	r.Use(Logger(logger))
	r.Use(Recoverer(logger))

	r.Get("/healthz", handleHealthz)

	return r
}

func handleHealthz(w http.ResponseWriter, _ *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusOK)
	_ = json.NewEncoder(w).Encode(map[string]string{"status": "ok"})
}
