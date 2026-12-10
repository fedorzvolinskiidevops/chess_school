package auth

import "context"

type ctxKey string

const ctxKeyUser ctxKey = "user"

type User struct {
	ID    string
	Email string
	Role  string
}

func WithUser(ctx context.Context, u User) context.Context {
	return context.WithValue(ctx, ctxKeyUser, u)
}

func UserFrom(ctx context.Context) (User, bool) {
	u, ok := ctx.Value(ctxKeyUser).(User)
	return u, ok
}
