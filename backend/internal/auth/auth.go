// Package auth holds accounts and sign-in sessions.
package auth

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"errors"
	"fmt"
	"net/mail"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
)

const (
	// SessionLifetime is how long a sign-in lasts, counted from signing in.
	SessionLifetime = 7 * 24 * time.Hour

	minPasswordLength = 8
	maxPasswordLength = 128
	maxEmailLength    = 254
)

var (
	ErrEmailTaken         = errors.New("email already has an account")
	ErrInvalidCredentials = errors.New("wrong email or password")
	ErrNoSession          = errors.New("no valid session")
)

// InvalidInputError says which form field is wrong. Message is shown to the user.
type InvalidInputError struct {
	Field   string
	Message string
}

func (e *InvalidInputError) Error() string { return e.Field + ": " + e.Message }

// DB is what the queries need: a pool, a connection or a transaction.
type DB interface {
	Exec(ctx context.Context, sql string, args ...any) (pgconn.CommandTag, error)
	QueryRow(ctx context.Context, sql string, args ...any) pgx.Row
}

// TxDB is a DB that can start a transaction.
type TxDB interface {
	DB
	Begin(ctx context.Context) (pgx.Tx, error)
}

type User struct {
	ID    int64  `json:"id"`
	Email string `json:"email"`
}

// Register creates an account and signs it in, returning the user and their
// session token. Both happen or neither does, so a failed sign-up can be retried.
func Register(ctx context.Context, db TxDB, email, password string) (User, string, error) {
	email = strings.TrimSpace(email)
	if !validEmail(email) {
		return User{}, "", &InvalidInputError{Field: "email", Message: "Enter a valid email address, like name@example.com."}
	}
	if length := utf8.RuneCountInString(password); length < minPasswordLength || length > maxPasswordLength {
		return User{}, "", &InvalidInputError{
			Field:   "password",
			Message: fmt.Sprintf("Use %d to %d characters.", minPasswordLength, maxPasswordLength),
		}
	}

	// Hashed before the transaction, so waiting for a hash slot doesn't hold a
	// database connection.
	hash, err := hashPassword(ctx, password)
	if err != nil {
		return User{}, "", err
	}

	user := User{Email: email}
	var token string
	err = pgx.BeginFunc(ctx, db, func(tx pgx.Tx) error {
		err := tx.QueryRow(ctx, `
			INSERT INTO users (email, password_hash) VALUES ($1, $2)
			ON CONFLICT (lower(email)) DO NOTHING
			RETURNING id`, email, hash).Scan(&user.ID)
		if errors.Is(err, pgx.ErrNoRows) {
			return ErrEmailTaken
		}
		if err != nil {
			return fmt.Errorf("insert user: %w", err)
		}
		token, err = CreateSession(ctx, tx, user.ID)
		return err
	})
	if err != nil {
		return User{}, "", err
	}
	return user, token, nil
}

// unknownUserHash is checked when an email has no account, so that answer takes
// as long as a wrong password and doesn't reveal who has one.
var unknownUserHash = func() string {
	hash, err := hashPassword(context.Background(), rand.Text())
	if err != nil {
		panic(err) // only a cancelled context fails, and this one never is
	}
	return hash
}()

// Login returns the user with this email and password, or ErrInvalidCredentials.
func Login(ctx context.Context, db DB, email, password string) (User, error) {
	email = strings.TrimSpace(email)
	// Nothing outside these limits can have an account.
	if !validEmail(email) || utf8.RuneCountInString(password) > maxPasswordLength {
		return User{}, ErrInvalidCredentials
	}

	var user User
	var hash string
	err := db.QueryRow(ctx,
		`SELECT id, email, password_hash FROM users WHERE lower(email) = lower($1)`, email,
	).Scan(&user.ID, &user.Email, &hash)
	if errors.Is(err, pgx.ErrNoRows) {
		hash = unknownUserHash
	} else if err != nil {
		return User{}, fmt.Errorf("load user: %w", err)
	}
	matches, err := passwordMatches(ctx, password, hash)
	if err != nil {
		return User{}, err
	}
	// The ID is 0 when the email has no account.
	if !matches || user.ID == 0 {
		return User{}, ErrInvalidCredentials
	}
	return user, nil
}

// CreateSession signs the user in and returns the token for their browser.
func CreateSession(ctx context.Context, db DB, userID int64) (string, error) {
	if _, err := db.Exec(ctx, `DELETE FROM sessions WHERE expires_at <= now()`); err != nil {
		return "", fmt.Errorf("delete expired sessions: %w", err)
	}
	token := rand.Text()
	_, err := db.Exec(ctx,
		`INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, $3)`,
		hashToken(token), userID, time.Now().Add(SessionLifetime))
	if err != nil {
		return "", fmt.Errorf("insert session: %w", err)
	}
	return token, nil
}

// SessionUser returns the user a token belongs to, or ErrNoSession if the token
// is unknown, signed out or expired.
func SessionUser(ctx context.Context, db DB, token string) (User, error) {
	var user User
	err := db.QueryRow(ctx, `
		SELECT u.id, u.email
		FROM sessions s
		JOIN users u ON u.id = s.user_id
		WHERE s.token_hash = $1 AND s.expires_at > now()`, hashToken(token)).Scan(&user.ID, &user.Email)
	if errors.Is(err, pgx.ErrNoRows) {
		return User{}, ErrNoSession
	}
	if err != nil {
		return User{}, fmt.Errorf("load session: %w", err)
	}
	return user, nil
}

// DeleteSession signs a token out. An unknown token is not an error.
func DeleteSession(ctx context.Context, db DB, token string) error {
	if _, err := db.Exec(ctx, `DELETE FROM sessions WHERE token_hash = $1`, hashToken(token)); err != nil {
		return fmt.Errorf("delete session: %w", err)
	}
	return nil
}

// hashToken uses plain SHA-256: a random 130-bit token can't be guessed, so it
// doesn't need a slow password hash.
func hashToken(token string) []byte {
	sum := sha256.Sum256([]byte(token))
	return sum[:]
}

func validEmail(email string) bool {
	if len(email) > maxEmailLength {
		return false
	}
	// ParseAddress also accepts "Name <a@b.c>", so the result must equal the input.
	address, err := mail.ParseAddress(email)
	if err != nil || address.Address != email {
		return false
	}
	domain := email[strings.LastIndex(email, "@")+1:]
	return strings.Contains(domain, ".")
}
