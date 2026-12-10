package config

import "os"

type Config struct {
	Addr        string
	Env         string
	LogLevel    string
	DatabaseURL string
	JWTSecret   string
}

func Load() Config {
	return Config{
		Addr:        getEnv("ADDR", ":8080"),
		Env:         getEnv("ENV", "dev"),
		LogLevel:    getEnv("LOG_LEVEL", "info"),
		DatabaseURL: getEnv("DATABASE_URL", "postgres://chess:chess@localhost:5432/chess_school?sslmode=disable"),
		JWTSecret:   getEnv("JWT_SECRET", "dev-secret-change-me"),
	}
}

func getEnv(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}
