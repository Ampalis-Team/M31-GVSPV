// Command simulator connects to NATS to publish the telemetry of the vehicles.
package main

import (
	"context"
	"log"
	"os"
	"os/signal"
	"syscall"

	"github.com/nats-io/nats.go"
)

func main() {
	url := os.Getenv("NATS_URL")
	if url == "" {
		log.Fatal("NATS_URL is not set")
	}

	// Keep trying if NATS restarts while the simulator is running
	nc, err := nats.Connect(url, nats.Name("simulator"), nats.MaxReconnects(-1))
	if err != nil {
		log.Fatalf("connect to NATS: %v", err)
	}
	defer nc.Close()
	log.Printf("connected to NATS at %s", nc.ConnectedUrlRedacted())

	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()
	<-ctx.Done()
	log.Print("shutting down")
}
