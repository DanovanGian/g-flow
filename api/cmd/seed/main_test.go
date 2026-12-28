package main

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func TestDemoSampleDateFallsWithinCurrentWeek(t *testing.T) {
	location := time.FixedZone("WIB", 7*60*60)
	tests := []struct {
		name string
		now  time.Time
		want string
	}{
		{name: "Monday", now: time.Date(2026, time.December, 28, 10, 0, 0, 0, location), want: "2026-12-28"},
		{name: "Sunday crossing year", now: time.Date(2027, time.January, 3, 10, 0, 0, 0, location), want: "2026-12-28"},
		{name: "next Monday", now: time.Date(2027, time.January, 4, 10, 0, 0, 0, location), want: "2027-01-04"},
	}

	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			start := demoWeekStart(test.now)
			sample := demoSampleDate(test.now)
			if got := start.Format("2006-01-02"); got != test.want {
				t.Fatalf("demoWeekStart() = %s, want %s", got, test.want)
			}
			if sample.Before(start) || !sample.Before(start.AddDate(0, 0, 7)) {
				t.Fatalf("demo sample date %s is outside week starting %s", sample, start)
			}
		})
	}
}

func TestWriteDemoProofCreatesPdf(t *testing.T) {
	workingDirectory, err := os.Getwd()
	if err != nil {
		t.Fatal(err)
	}
	if err := os.Chdir(t.TempDir()); err != nil {
		t.Fatal(err)
	}
	defer func() {
		if err := os.Chdir(workingDirectory); err != nil {
			t.Error(err)
		}
	}()

	name, created, err := writeDemoProof()
	if err != nil {
		t.Fatal(err)
	}
	if !created {
		t.Fatal("writeDemoProof did not report creating a file")
	}
	data, err := os.ReadFile(filepath.Join("uploads", name))
	if err != nil {
		t.Fatal(err)
	}
	if !strings.HasPrefix(string(data), "%PDF-1.4\n") || !strings.HasSuffix(string(data), "%%EOF\n") {
		t.Fatal("generated proof does not have a valid PDF header and footer")
	}
}
