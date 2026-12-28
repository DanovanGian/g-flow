package handlers

import (
	"testing"
	"time"
)

func TestNextMonthlyDateClampsToMonthEnd(t *testing.T) {
	tests := []struct {
		name string
		date time.Time
		want string
	}{
		{name: "leap February", date: time.Date(2024, time.January, 31, 0, 0, 0, 0, time.UTC), want: "2024-02-29"},
		{name: "common February", date: time.Date(2023, time.January, 31, 0, 0, 0, 0, time.UTC), want: "2023-02-28"},
		{name: "30 day month", date: time.Date(2026, time.October, 31, 0, 0, 0, 0, time.UTC), want: "2026-11-30"},
	}

	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			if got := nextMonthlyDate(test.date, test.date.Day()).Format("2006-01-02"); got != test.want {
				t.Fatalf("nextMonthlyDate(%s) = %s, want %s", test.date.Format("2006-01-02"), got, test.want)
			}
		})
	}
}

func TestNextMonthlyDatePreservesDayAfterShortMonth(t *testing.T) {
	february := time.Date(2024, time.February, 29, 0, 0, 0, 0, time.UTC)
	if got := nextMonthlyDate(february, 31).Format("2006-01-02"); got != "2024-03-31" {
		t.Fatalf("nextMonthlyDate(%s, 31) = %s, want 2024-03-31", february.Format("2006-01-02"), got)
	}
}
