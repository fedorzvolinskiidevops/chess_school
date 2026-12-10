package notify

import (
	"context"
	"log/slog"
)

type Message struct {
	To      string
	Subject string
	Body    string
}

type Notifier interface {
	Send(ctx context.Context, msg Message) error
}

type StubNotifier struct {
	logger *slog.Logger
}

func NewStub(logger *slog.Logger) *StubNotifier {
	return &StubNotifier{logger: logger}
}

func (s *StubNotifier) Send(_ context.Context, msg Message) error {
	s.logger.Info("email stub",
		slog.String("to", msg.To),
		slog.String("subject", msg.Subject),
		slog.String("body", msg.Body),
	)
	return nil
}
