package main

import (
	"context"
	"encoding/json"
	"errors"
	"log"
	"math"
	"time"
	"uuid"

	"github.com/nats-io/nats.go/jetstream"
)

// The payload of docs/contracts/events.md.
type telemetry struct {
	EventID    string         `json:"eventId"`
	OccurredAt time.Time      `json:"occurredAt"`
	VIN        string         `json:"vin"`
	MeasuredAt time.Time      `json:"measuredAt"`
	Signals    map[string]any `json:"signals"`
}

// ensureStream creates the stream if it is missing, as every service that
// publishes or consumes does.
func ensureStream(ctx context.Context, js jetstream.JetStream) error {
	_, err := js.Stream(ctx, "TELEMETRY")
	if !errors.Is(err, jetstream.ErrStreamNotFound) {
		return err
	}
	_, err = js.CreateStream(ctx, jetstream.StreamConfig{
		Name:      "TELEMETRY",
		Subjects:  []string{"telemetry.>"},
		Retention: jetstream.LimitsPolicy,
		Storage:   jetstream.FileStorage,
		MaxAge:    time.Hour,
	})
	return err
}

func publish(ctx context.Context, js jetstream.JetStream, v vehicle, signals map[string]any, measuredAt time.Time) error {
	event := telemetry{
		EventID:    uuid.New().String(),
		OccurredAt: time.Now().UTC(),
		VIN:        v.VIN,
		MeasuredAt: measuredAt,
		Signals:    signals,
	}
	data, err := json.Marshal(event)
	if err != nil {
		return err
	}
	// JetStream drops a copy with the same id.
	_, err = js.Publish(ctx, "telemetry."+v.VIN, data, jetstream.WithMsgID(event.EventID))
	return err
}

func publishAll(ctx context.Context, js jetstream.JetStream, cfg config) {
	measuredAt := time.Now().UTC()
	elapsed := measuredAt.Sub(cfg.StartedAt).Seconds()
	for _, v := range cfg.Vehicles {
		signals := cfg.Profiles[v.Profile].measure(v, elapsed)
		// A failed event is not sent again: the next one has newer values.
		if err := publish(ctx, js, v, signals, measuredAt); err != nil {
			log.Printf("telemetry of %s not published: %v", v.VIN, err)
		}
	}
}

// measure depends only on the time, so the values go on where they were after a
// restart. It matters for the distance: vehicles discards one that goes down.
func (p profile) measure(v vehicle, elapsed float64) map[string]any {
	signals := map[string]any{
		distanceSignal: math.Round(v.InitialDistance + p[speedSignal].distance(elapsed)),
	}
	for path, s := range p {
		if s.Value != nil {
			signals[path] = s.Value
		} else {
			signals[path] = math.Round(s.wave(elapsed))
		}
	}
	return signals
}

func (s signalSpec) wave(elapsed float64) float64 {
	return s.Min + (s.Max-s.Min)*(1-math.Cos(2*math.Pi*elapsed/s.PeriodSeconds))/2
}

// distance is the integral of the speed wave: km/h in, metres out.
func (s signalSpec) distance(elapsed float64) float64 {
	turn := 2 * math.Pi / s.PeriodSeconds
	kmhSeconds := s.Min*elapsed + (s.Max-s.Min)*(elapsed-math.Sin(turn*elapsed)/turn)/2
	return kmhSeconds / 3.6
}
