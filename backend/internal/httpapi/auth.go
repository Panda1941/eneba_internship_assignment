package httpapi

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"log/slog"
	"net/http"
	"strings"
	"time"

	"github.com/Panda1941/eneba_internship_assignment/backend/internal/auth"
)

const (
	// maxCredentialsBytes is far above any valid email and password.
	maxCredentialsBytes = 4 << 10
	// bodyTimeout stops a client from holding a connection open by sending its
	// request body very slowly.
	bodyTimeout = 10 * time.Second
)

type credentials struct {
	Email    string `json:"email"`
	Password string `json:"password"`
}

// fieldErrorResponse is an error that belongs to one form field.
type fieldErrorResponse struct {
	Error string `json:"error"`
	Field string `json:"field"`
}

func (s *Server) handleRegister(w http.ResponseWriter, r *http.Request) {
	input, ok := readCredentials(w, r)
	if !ok {
		return
	}
	user, token, err := auth.Register(r.Context(), s.db, input.Email, input.Password)
	var invalid *auth.InvalidInputError
	switch {
	case errors.As(err, &invalid):
		writeJSON(w, http.StatusBadRequest, fieldErrorResponse{Error: invalid.Message, Field: invalid.Field})
	case errors.Is(err, auth.ErrEmailTaken):
		writeJSON(w, http.StatusConflict, fieldErrorResponse{Error: "This email already has an account. Log in instead.", Field: "email"})
	case err != nil:
		serverError(w, r, "register", err)
	default:
		writeSession(w, http.StatusCreated, token, user)
	}
}

func (s *Server) handleLogin(w http.ResponseWriter, r *http.Request) {
	input, ok := readCredentials(w, r)
	if !ok {
		return
	}
	user, err := auth.Login(r.Context(), s.db, input.Email, input.Password)
	switch {
	case errors.Is(err, auth.ErrInvalidCredentials):
		writeError(w, http.StatusUnauthorized, "Wrong email or password.")
	case err != nil:
		serverError(w, r, "log in", err)
	default:
		token, err := auth.CreateSession(r.Context(), s.db, user.ID)
		if err != nil {
			serverError(w, r, "start session", err)
			return
		}
		writeSession(w, http.StatusOK, token, user)
	}
}

func writeSession(w http.ResponseWriter, status int, token string, user auth.User) {
	writeJSON(w, status, map[string]any{"token": token, "user": user})
}

func (s *Server) handleMe(w http.ResponseWriter, r *http.Request, user auth.User) {
	writeJSON(w, http.StatusOK, map[string]any{"user": user})
}

func (s *Server) handleLogout(w http.ResponseWriter, r *http.Request) {
	if err := auth.DeleteSession(r.Context(), s.db, bearerToken(r)); err != nil {
		serverError(w, r, "log out", err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

// requireUser wraps a handler that only signed-in users may call and passes it
// the user. Everyone else gets a 401.
func (s *Server) requireUser(next func(http.ResponseWriter, *http.Request, auth.User)) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		user, err := auth.SessionUser(r.Context(), s.db, bearerToken(r))
		switch {
		case errors.Is(err, auth.ErrNoSession):
			writeError(w, http.StatusUnauthorized, "Log in to continue.")
		case err != nil:
			serverError(w, r, "check session", err)
		default:
			next(w, r, user)
		}
	}
}

// bearerToken reads "Authorization: Bearer <token>". It is empty, which matches
// no session, when the header is missing.
func bearerToken(r *http.Request) string {
	scheme, token, _ := strings.Cut(r.Header.Get("Authorization"), " ")
	if !strings.EqualFold(scheme, "Bearer") {
		return ""
	}
	return token
}

func readCredentials(w http.ResponseWriter, r *http.Request) (credentials, bool) {
	body, err := readBody(w, r, maxCredentialsBytes)
	var input credentials
	if err == nil {
		err = json.Unmarshal(body, &input)
	}
	if err != nil {
		writeError(w, http.StatusBadRequest, "Send a JSON object with email and password.")
		return credentials{}, false
	}
	return input, true
}

func readBody(w http.ResponseWriter, r *http.Request, maxBytes int64) ([]byte, error) {
	conn := http.NewResponseController(w)
	if err := conn.SetReadDeadline(time.Now().Add(bodyTimeout)); err != nil {
		slog.Error("set read deadline", "error", err)
	}
	body, err := io.ReadAll(http.MaxBytesReader(w, r.Body, maxBytes))
	if err == nil {
		// Only once the whole body is in: left running, the deadline would cancel
		// a slow request, and cleared early, the server would wait for the rest.
		err = conn.SetReadDeadline(time.Time{})
	}
	return body, err
}

func serverError(w http.ResponseWriter, r *http.Request, action string, err error) {
	if errors.Is(err, context.Canceled) && r.Context().Err() != nil {
		// The client went away; nobody is left to answer.
		return
	}
	slog.Error(action, "path", r.URL.Path, "error", err)
	writeError(w, http.StatusInternalServerError, "Something went wrong on our side. Try again.")
}
