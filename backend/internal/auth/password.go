package auth

import (
	"context"
	"crypto/rand"
	"crypto/subtle"
	"encoding/base64"
	"fmt"
	"strings"

	"golang.org/x/crypto/argon2"
)

// Argon2id with OWASP's minimum settings: 19 MiB of memory, 2 passes, 1 thread.
const (
	argonMemoryKiB = 19 * 1024
	argonPasses    = 2
	argonThreads   = 1
	saltBytes      = 16
	hashBytes      = 32
)

// hashSlots caps how many passwords are hashed at once. Each one takes 19 MiB,
// so a burst of sign-ins could otherwise use up a small server's memory.
var hashSlots = make(chan struct{}, 4)

// argon2id waits for a free slot, but not for a client that has already left.
func argon2id(ctx context.Context, password string, salt []byte, passes, memoryKiB uint32, threads uint8, length uint32) ([]byte, error) {
	select {
	case hashSlots <- struct{}{}:
	case <-ctx.Done():
		return nil, fmt.Errorf("wait to hash password: %w", ctx.Err())
	}
	defer func() { <-hashSlots }()
	return argon2.IDKey([]byte(password), salt, passes, memoryKiB, threads, length), nil
}

// hashPassword returns the hash in the standard "$argon2id$v=..$m=..,t=..,p=..$salt$hash"
// form. The settings travel with each hash, so raising them later doesn't lock
// existing users out.
func hashPassword(ctx context.Context, password string) (string, error) {
	salt := make([]byte, saltBytes)
	rand.Read(salt) // never fails: crypto/rand crashes the program instead
	hash, err := argon2id(ctx, password, salt, argonPasses, argonMemoryKiB, argonThreads, hashBytes)
	if err != nil {
		return "", err
	}
	return fmt.Sprintf("$argon2id$v=%d$m=%d,t=%d,p=%d$%s$%s",
		argon2.Version, argonMemoryKiB, argonPasses, argonThreads,
		base64.RawStdEncoding.EncodeToString(salt), base64.RawStdEncoding.EncodeToString(hash)), nil
}

// passwordMatches is false for anything that isn't an argon2id hash, such as
// the "!" of seeded buyers.
func passwordMatches(ctx context.Context, password, encoded string) (bool, error) {
	parts := strings.Split(encoded, "$")
	if len(parts) != 6 || parts[1] != "argon2id" || parts[2] != fmt.Sprintf("v=%d", argon2.Version) {
		return false, nil
	}
	var memoryKiB, passes uint32
	var threads uint8
	if _, err := fmt.Sscanf(parts[3], "m=%d,t=%d,p=%d", &memoryKiB, &passes, &threads); err != nil {
		return false, nil
	}
	salt, err := base64.RawStdEncoding.DecodeString(parts[4])
	if err != nil {
		return false, nil
	}
	want, err := base64.RawStdEncoding.DecodeString(parts[5])
	if err != nil || len(want) == 0 {
		return false, nil
	}
	got, err := argon2id(ctx, password, salt, passes, memoryKiB, threads, uint32(len(want)))
	if err != nil {
		return false, err
	}
	return subtle.ConstantTimeCompare(got, want) == 1, nil
}
