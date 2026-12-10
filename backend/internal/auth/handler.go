package auth

import (
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"
	"strings"
)

type Handler struct {
	service *Service
	logger  *slog.Logger
}

func NewHandler(service *Service, logger *slog.Logger) *Handler {
	return &Handler{service: service, logger: logger}
}

type credentialsRequest struct {
	Email    string `json:"email"`
	Password string `json:"password"`
}

type authResponse struct {
	User struct {
		ID    string `json:"id"`
		Email string `json:"email"`
		Role  string `json:"role"`
	} `json:"user"`
	TokenPair
}

func writeError(w http.ResponseWriter, code int, message string) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(code)
	_ = json.NewEncoder(w).Encode(map[string]string{"error": message})
}

func (h *Handler) statusFor(err error) (int, string) {
	switch {
	case errors.Is(err, ErrValidation):
		return http.StatusBadRequest, err.Error()
	case errors.Is(err, ErrEmailTaken):
		return http.StatusConflict, "email already taken"
	case errors.Is(err, ErrInvalidCredentials):
		return http.StatusUnauthorized, "invalid email or password"
	default:
		h.logger.Error("auth internal error", slog.Any("error", err))
		return http.StatusInternalServerError, "internal error"
	}
}

func (h *Handler) userAgent(r *http.Request) string {
	return strings.TrimSpace(r.Header.Get("User-Agent"))
}

func (h *Handler) respondPair(w http.ResponseWriter, code int, u User, pair TokenPair) {
	var resp authResponse
	resp.User.ID = u.ID
	resp.User.Email = u.Email
	resp.User.Role = u.Role
	resp.TokenPair = pair

	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(code)
	_ = json.NewEncoder(w).Encode(resp)
}

func (h *Handler) Register(w http.ResponseWriter, r *http.Request) {
	var req credentialsRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid JSON body")
		return
	}

	user, pair, err := h.service.Register(r.Context(), req.Email, req.Password, h.userAgent(r))
	if err != nil {
		code, msg := h.statusFor(err)
		writeError(w, code, msg)
		return
	}
	h.respondPair(w, http.StatusCreated, user, pair)
}

func (h *Handler) Login(w http.ResponseWriter, r *http.Request) {
	var req credentialsRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid JSON body")
		return
	}

	user, pair, err := h.service.Login(r.Context(), req.Email, req.Password, h.userAgent(r))
	if err != nil {
		code, msg := h.statusFor(err)
		writeError(w, code, msg)
		return
	}
	h.respondPair(w, http.StatusOK, user, pair)
}

type refreshRequest struct {
	RefreshToken string `json:"refresh_token"`
}

func (h *Handler) Refresh(w http.ResponseWriter, r *http.Request) {
	var req refreshRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil || req.RefreshToken == "" {
		writeError(w, http.StatusBadRequest, "refresh_token required")
		return
	}

	user, pair, err := h.service.Refresh(r.Context(), req.RefreshToken, h.userAgent(r))
	if err != nil {
		code, msg := h.statusFor(err)
		writeError(w, code, msg)
		return
	}
	h.respondPair(w, http.StatusOK, user, pair)
}

func (h *Handler) Logout(w http.ResponseWriter, r *http.Request) {
	var req refreshRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil || req.RefreshToken == "" {
		writeError(w, http.StatusBadRequest, "refresh_token required")
		return
	}

	if err := h.service.Logout(r.Context(), req.RefreshToken); err != nil {
		code, msg := h.statusFor(err)
		writeError(w, code, msg)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusOK)
	_ = json.NewEncoder(w).Encode(map[string]string{"status": "logged out"})
}
