// Command simulator publishes the telemetry of the vehicles on NATS JetStream.
package main

import (
	"context"
	"log"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/nats-io/nats.go"
	"github.com/nats-io/nats.go/jetstream"
)

func main() {
	url := os.Getenv("NATS_URL")
	if url == "" {
		log.Fatal("NATS_URL is not set")
	}
	cfg, err := loadConfig("config.json")
	if err != nil {
		log.Fatalf("read config.json: %v", err)
	}

	// Keep trying if NATS restarts while the simulator is running.
	nc, err := nats.Connect(url, nats.Name("simulator"), nats.MaxReconnects(-1))
	if err != nil {
		log.Fatalf("connect to NATS: %v", err)
	}
	defer nc.Close()
	log.Printf("connected to NATS at %s", nc.ConnectedUrlRedacted())

	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	js, err := jetstream.New(nc)
	if err != nil {
		log.Fatalf("open JetStream: %v", err)
	}
	if err := ensureStream(ctx, js); err != nil {
		log.Fatalf("create the TELEMETRY stream: %v", err)
	}
	log.Printf("publishing %d vehicles every %d seconds", len(cfg.Vehicles), cfg.IntervalSeconds)

	ticker := time.NewTicker(time.Duration(cfg.IntervalSeconds) * time.Second)
	defer ticker.Stop()
	for {
		publishAll(ctx, js, cfg)
		select {
		case <-ctx.Done():
			log.Print("shutting down")
			return
		case <-ticker.C:
		}
	}
}
