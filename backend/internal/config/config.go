package config

import "os"

type Config struct {
	Addr     string
	Env      string
	LogLevel string
}

func Load() Config {
	return Config{
		Addr:     getEnv("ADDR", ":8080"),
		Env:      getEnv("ENV", "dev"),
		LogLevel: getEnv("LOG_LEVEL", "info"),
	}
}

func getEnv(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}
