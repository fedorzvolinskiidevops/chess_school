package puzzle

import (
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"
	"strconv"
	"time"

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

func (h *Handler) statusFor(err error) (int, string) {
	switch {
	case errors.Is(err, ErrValidation):
		return http.StatusBadRequest, err.Error()
	case errors.Is(err, ErrForbidden):
		return http.StatusForbidden, "forbidden"
	case errors.Is(err, ErrNotFound):
		return http.StatusNotFound, "not found"
	default:
		h.logger.Error("puzzle internal error", slog.Any("error", err))
		return http.StatusInternalServerError, "internal error"
	}
}

func (h *Handler) fail(w http.ResponseWriter, err error) {
	code, msg := h.statusFor(err)
	writeError(w, code, msg)
}

type publicPuzzle struct {
	ID         string    `json:"id"`
	Title      string    `json:"title"`
	FEN        string    `json:"fen"`
	MoveCount  int       `json:"move_count"`
	Theme      string    `json:"theme"`
	Difficulty int       `json:"difficulty"`
	SetID      string    `json:"set_id,omitempty"`
	CreatedAt  time.Time `json:"created_at"`
}

func toPublic(p Puzzle) publicPuzzle {
	return publicPuzzle{
		ID:         p.ID,
		Title:      p.Title,
		FEN:        p.FEN,
		MoveCount:  (len(p.Solution) + 1) / 2,
		Theme:      p.Theme,
		Difficulty: p.Difficulty,
		SetID:      p.SetID,
		CreatedAt:  p.CreatedAt,
	}
}

type puzzleRequest struct {
	Title         string   `json:"title"`
	FEN           string   `json:"fen"`
	Solution      []string `json:"solution"`
	OpponentMoves []string `json:"opponent_moves"`
	Theme         string   `json:"theme"`
	Difficulty    int      `json:"difficulty"`
	SetID         string   `json:"set_id"`
}

func (req puzzleRequest) toPuzzle() Puzzle {
	return Puzzle{
		Title:         req.Title,
		FEN:           req.FEN,
		Solution:      req.Solution,
		OpponentMoves: req.OpponentMoves,
		Theme:         req.Theme,
		Difficulty:    req.Difficulty,
		SetID:         req.SetID,
	}
}

type movesRequest struct {
	Moves []string `json:"moves"`
}

func decodeBody(w http.ResponseWriter, r *http.Request, dst any) bool {
	if err := json.NewDecoder(r.Body).Decode(dst); err != nil {
		writeError(w, http.StatusBadRequest, "invalid JSON body")
		return false
	}
	return true
}

func (h *Handler) ListPuzzles(w http.ResponseWriter, r *http.Request) {
	f := Filters{
		Theme: r.URL.Query().Get("theme"),
		SetID: r.URL.Query().Get("set_id"),
	}
	if raw := r.URL.Query().Get("difficulty"); raw != "" {
		d, err := strconv.Atoi(raw)
		if err != nil {
			writeError(w, http.StatusBadRequest, "difficulty must be an integer")
			return
		}
		f.Difficulty = d
	}
	list, err := h.service.ListPuzzles(r.Context(), f)
	if err != nil {
		h.fail(w, err)
		return
	}
	public := make([]publicPuzzle, 0, len(list))
	for _, p := range list {
		public = append(public, toPublic(p))
	}
	writeJSON(w, http.StatusOK, map[string]any{"puzzles": public})
}

func (h *Handler) GetPuzzle(w http.ResponseWriter, r *http.Request) {
	p, err := h.service.Puzzle(r.Context(), chi.URLParam(r, "puzzleID"))
	if err != nil {
		h.fail(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"puzzle": toPublic(p)})
}

func (h *Handler) CheckPuzzle(w http.ResponseWriter, r *http.Request) {
	var req movesRequest
	if !decodeBody(w, r, &req) {
		return
	}
	res, err := h.service.CheckMoves(r.Context(), chi.URLParam(r, "puzzleID"), req.Moves)
	if err != nil {
		h.fail(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"result": res})
}

func (h *Handler) SubmitAttempt(w http.ResponseWriter, r *http.Request) {
	u, ok := auth.UserFrom(r.Context())
	if !ok {
		writeError(w, http.StatusUnauthorized, "unauthorized")
		return
	}
	var req movesRequest
	if !decodeBody(w, r, &req) {
		return
	}
	res, attempt, err := h.service.SubmitAttempt(r.Context(), chi.URLParam(r, "puzzleID"), u.ID, req.Moves)
	if err != nil {
		h.fail(w, err)
		return
	}
	body := map[string]any{"result": res}
	if attempt.ID != "" {
		body["attempt"] = attempt
	}
	writeJSON(w, http.StatusOK, body)
}

func (h *Handler) MyStats(w http.ResponseWriter, r *http.Request) {
	u, ok := auth.UserFrom(r.Context())
	if !ok {
		writeError(w, http.StatusUnauthorized, "unauthorized")
		return
	}
	stats, err := h.service.MyStats(r.Context(), u.ID)
	if err != nil {
		h.fail(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"stats": stats})
}

func (h *Handler) CreatePuzzle(w http.ResponseWriter, r *http.Request) {
	u, ok := auth.UserFrom(r.Context())
	if !ok {
		writeError(w, http.StatusUnauthorized, "unauthorized")
		return
	}
	var req puzzleRequest
	if !decodeBody(w, r, &req) {
		return
	}
	created, err := h.service.CreatePuzzle(r.Context(), u.ID, req.toPuzzle())
	if err != nil {
		h.fail(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, map[string]any{"puzzle": created})
}

func (h *Handler) AdminGetPuzzle(w http.ResponseWriter, r *http.Request) {
	p, err := h.service.Puzzle(r.Context(), chi.URLParam(r, "id"))
	if err != nil {
		h.fail(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"puzzle": p})
}

func (h *Handler) UpdatePuzzle(w http.ResponseWriter, r *http.Request) {
	var req puzzleRequest
	if !decodeBody(w, r, &req) {
		return
	}
	updated, err := h.service.UpdatePuzzle(r.Context(), chi.URLParam(r, "id"), req.toPuzzle())
	if err != nil {
		h.fail(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"puzzle": updated})
}

func (h *Handler) DeletePuzzle(w http.ResponseWriter, r *http.Request) {
	if err := h.service.DeletePuzzle(r.Context(), chi.URLParam(r, "id")); err != nil {
		h.fail(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"status": "deleted"})
}

type setRequest struct {
	Title       string `json:"title"`
	Description string `json:"description"`
}

func (h *Handler) CreateSet(w http.ResponseWriter, r *http.Request) {
	u, ok := auth.UserFrom(r.Context())
	if !ok {
		writeError(w, http.StatusUnauthorized, "unauthorized")
		return
	}
	var req setRequest
	if !decodeBody(w, r, &req) {
		return
	}
	created, err := h.service.CreateSet(r.Context(), u.ID, Set{Title: req.Title, Description: req.Description})
	if err != nil {
		h.fail(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, map[string]any{"set": created})
}

func (h *Handler) ListSets(w http.ResponseWriter, r *http.Request) {
	list, err := h.service.ListSets(r.Context())
	if err != nil {
		h.fail(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"sets": list})
}

func (h *Handler) GetSet(w http.ResponseWriter, r *http.Request) {
	x, err := h.service.Set(r.Context(), chi.URLParam(r, "setID"))
	if err != nil {
		h.fail(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"set": x})
}

func (h *Handler) UpdateSet(w http.ResponseWriter, r *http.Request) {
	var req setRequest
	if !decodeBody(w, r, &req) {
		return
	}
	updated, err := h.service.UpdateSet(r.Context(), chi.URLParam(r, "setID"), Set{Title: req.Title, Description: req.Description})
	if err != nil {
		h.fail(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"set": updated})
}

func (h *Handler) DeleteSet(w http.ResponseWriter, r *http.Request) {
	if err := h.service.DeleteSet(r.Context(), chi.URLParam(r, "setID")); err != nil {
		h.fail(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"status": "deleted"})
}

type mySetProgress struct {
	SetWithStats
	SolvedByUser int `json:"solved_by_user"`
}

func (h *Handler) MySetProgress(w http.ResponseWriter, r *http.Request) {
	u, ok := auth.UserFrom(r.Context())
	if !ok {
		writeError(w, http.StatusUnauthorized, "unauthorized")
		return
	}
	sets, err := h.service.ListSets(r.Context())
	if err != nil {
		h.fail(w, err)
		return
	}
	progress, err := h.service.SetProgress(r.Context(), u.ID)
	if err != nil {
		h.fail(w, err)
		return
	}
	bySet := make(map[string]int, len(progress))
	for _, p := range progress {
		bySet[p.SetID] = p.SolvedByUser
	}
	list := make([]mySetProgress, 0, len(sets))
	for _, x := range sets {
		list = append(list, mySetProgress{SetWithStats: x, SolvedByUser: bySet[x.ID]})
	}
	writeJSON(w, http.StatusOK, map[string]any{"sets": list})
}

type assignRequest struct {
	SetID string `json:"set_id"`
}

func (h *Handler) AssignPuzzle(w http.ResponseWriter, r *http.Request) {
	var req assignRequest
	if !decodeBody(w, r, &req) {
		return
	}
	if err := h.service.AssignPuzzle(r.Context(), chi.URLParam(r, "id"), req.SetID); err != nil {
		h.fail(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"status": "assigned"})
}

type importRequest struct {
	URL   string `json:"url"`
	Title string `json:"title"`
	SetID string `json:"set_id"`
}

func (h *Handler) ImportLichess(w http.ResponseWriter, r *http.Request) {
	u, ok := auth.UserFrom(r.Context())
	if !ok {
		writeError(w, http.StatusUnauthorized, "unauthorized")
		return
	}
	var req importRequest
	if !decodeBody(w, r, &req) {
		return
	}
	created, err := h.service.ImportLichess(r.Context(), u.ID, req.URL, req.Title, req.SetID)
	if err != nil {
		h.fail(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, map[string]any{"puzzle": created})
}
