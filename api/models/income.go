package models

import "time"

type Income struct {
	ID         uint      `json:"id"`
	PeriodID   uint      `gorm:"not null" json:"period_id"`
	Amount     int64     `gorm:"not null" json:"amount"`
	Note       string    `json:"note"`
	ReceivedAt time.Time `gorm:"not null" json:"received_at"`
}