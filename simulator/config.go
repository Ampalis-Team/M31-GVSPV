package main

import (
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"regexp"
	"time"
)

const (
	speedSignal    = "Vehicle.Speed"
	distanceSignal = "Vehicle.TraveledDistance"
)

// Same rule as docs/contracts/events.md: vehicles discards any other VIN.
var vinPattern = regexp.MustCompile(`^[A-HJ-NPR-Z0-9]{17}$`)

type config struct {
	IntervalSeconds int `json:"intervalSeconds"`
	// When the vehicles had their InitialDistance.
	StartedAt time.Time          `json:"startedAt"`
	Vehicles  []vehicle          `json:"vehicles"`
	Profiles  map[string]profile `json:"profiles"`
}

type vehicle struct {
	VIN     string `json:"vin"`
	Profile string `json:"profile"`
	// In metres.
	InitialDistance float64 `json:"initialDistance"`
}

// profile lists the signals that a kind of vehicle sends, by VSS path.
type profile map[string]signalSpec

// signalSpec is either a fixed Value or a wave between Min and Max.
type signalSpec struct {
	Value         any     `json:"value"`
	Min           float64 `json:"min"`
	Max           float64 `json:"max"`
	PeriodSeconds float64 `json:"periodSeconds"`
}

func loadConfig(path string) (config, error) {
	var cfg config
	data, err := os.ReadFile(path)
	if err != nil {
		return cfg, err
	}
	if err := json.Unmarshal(data, &cfg); err != nil {
		return cfg, err
	}
	return cfg, cfg.validate()
}

func (c config) validate() error {
	if c.IntervalSeconds <= 0 {
		return errors.New("intervalSeconds must be positive")
	}
	for name, p := range c.Profiles {
		for path, s := range p {
			if s.Value == nil && (s.PeriodSeconds <= 0 || s.Max < s.Min) {
				return fmt.Errorf("profile %s: %s needs a value, or min, max and periodSeconds", name, path)
			}
		}
		// The distance is computed from the speed.
		if s, ok := p[speedSignal]; !ok || s.Value != nil || s.Min < 0 {
			return fmt.Errorf("profile %s: %s must be a wave that is never negative", name, speedSignal)
		}
	}
	for _, v := range c.Vehicles {
		if !vinPattern.MatchString(v.VIN) {
			return fmt.Errorf("invalid VIN %q", v.VIN)
		}
		if _, ok := c.Profiles[v.Profile]; !ok {
			return fmt.Errorf("vehicle %s: unknown profile %q", v.VIN, v.Profile)
		}
	}
	return nil
}
