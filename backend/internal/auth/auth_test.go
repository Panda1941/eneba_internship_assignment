package auth

import (
	"context"
	"errors"
	"net/url"
	"strings"
	"testing"

	"github.com/jackc/pgx/v5"

	"github.com/Panda1941/eneba_internship_assignment/backend/internal/config"
)

func TestPasswordHash(t *testing.T) {
	ctx := t.Context()
	hash, err := hashPassword(ctx, "correct horse")
	if err != nil {
		t.Fatal(err)
	}
	if ok, err := passwordMatches(ctx, "correct horse", hash); err != nil || !ok {
		t.Errorf("the right password doesn't match: %v", err)
	}
	if ok, _ := passwordMatches(ctx, "Correct horse", hash); ok {
		t.Error("a wrong password matches")
	}
	if again, _ := hashPassword(ctx, "correct horse"); again == hash {
		t.Error("two hashes of one password are equal, so the salt isn't random")
	}
	for _, bad := range []string{"", "!", "$argon2id$v=19$m=19456,t=2,p=1$$"} {
		if ok, _ := passwordMatches(ctx, "", bad); ok {
			t.Errorf("passwordMatches accepts the hash %q", bad)
		}
	}
}

func TestValidEmail(t *testing.T) {
	for _, good := range []string{"a@b.co", "first.last+tag@sub.example.com"} {
		if !validEmail(good) {
			t.Errorf("validEmail(%q) = false", good)
		}
	}
	for _, bad := range []string{"", "a", "a@", "@b.co", "a@localhost", "Name <a@b.co>", "a@b.co, c@d.co", "a\x00@b.co", strings.Repeat("a", 250) + "@b.co"} {
		if validEmail(bad) {
			t.Errorf("validEmail(%q) = true", bad)
		}
	}
}

// Runs in a transaction that is rolled back, so nothing is stored.
func TestAccountAndSession(t *testing.T) {
	ctx := t.Context()
	databaseURL := config.Load().DatabaseURL
	// The test holds table locks, so it never runs against a shared database.
	u, err := url.Parse(databaseURL)
	if err != nil || (u.Hostname() != "localhost" && u.Hostname() != "127.0.0.1" && u.Hostname() != "::1") {
		t.Skip("skipping: DATABASE_URL is not a local database")
	}
	conn, err := pgx.Connect(ctx, databaseURL)
	if err != nil {
		t.Skipf("skipping: database not reachable (run docker compose up -d --wait): %v", err)
	}
	t.Cleanup(func() { _ = conn.Close(context.Background()) })
	tx, err := conn.Begin(ctx)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = tx.Rollback(context.Background()) })

	// The catalog tests truncate these tables at the same time. Locking them in
	// the same order as that TRUNCATE makes one wait for the other, not deadlock.
	if _, err := tx.Exec(ctx, `LOCK TABLE sessions, users IN ROW EXCLUSIVE MODE`); err != nil {
		t.Fatal(err)
	}

	user, first, err := Register(ctx, tx, " Auth.Test@example.test ", "long enough")
	if err != nil {
		t.Fatalf("Register: %v", err)
	}
	if user.Email != "Auth.Test@example.test" {
		t.Errorf("email = %q, want it trimmed", user.Email)
	}
	if _, _, err := Register(ctx, tx, "auth.test@EXAMPLE.test", "long enough"); !errors.Is(err, ErrEmailTaken) {
		t.Errorf("registering the same email in another case: %v, want ErrEmailTaken", err)
	}
	var invalid *InvalidInputError
	if _, _, err := Register(ctx, tx, "other@example.test", "short"); !errors.As(err, &invalid) || invalid.Field != "password" {
		t.Errorf("short password: %v, want a password error", err)
	}

	if got, err := Login(ctx, tx, "AUTH.test@example.test", "long enough"); err != nil || got != user {
		t.Errorf("Login = %v, %v, want %v", got, err, user)
	}
	for email, password := range map[string]string{"auth.test@example.test": "wrong password", "nobody@example.test": "long enough"} {
		if _, err := Login(ctx, tx, email, password); !errors.Is(err, ErrInvalidCredentials) {
			t.Errorf("Login(%s, %s): %v, want ErrInvalidCredentials", email, password, err)
		}
	}

	second, err := CreateSession(ctx, tx, user.ID)
	if err != nil {
		t.Fatalf("CreateSession: %v", err)
	}
	if got, err := SessionUser(ctx, tx, first); err != nil || got != user {
		t.Errorf("SessionUser = %v, %v, want %v", got, err, user)
	}
	if err := DeleteSession(ctx, tx, first); err != nil {
		t.Fatalf("DeleteSession: %v", err)
	}
	if _, err := SessionUser(ctx, tx, first); !errors.Is(err, ErrNoSession) {
		t.Errorf("signed-out token: %v, want ErrNoSession", err)
	}
	if _, err := SessionUser(ctx, tx, second); err != nil {
		t.Errorf("signing out one browser ended the other's session: %v", err)
	}
	if _, err := tx.Exec(ctx, `UPDATE sessions SET expires_at = now() WHERE user_id = $1`, user.ID); err != nil {
		t.Fatal(err)
	}
	if _, err := SessionUser(ctx, tx, second); !errors.Is(err, ErrNoSession) {
		t.Errorf("expired token: %v, want ErrNoSession", err)
	}
}
