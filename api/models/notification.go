package models

import "time"

type Notification struct {
	ID        uint       `json:"id"`
	UserID    uint       `gorm:"not null;index" json:"user_id"`
	BudgetID  *uint      `json:"budget_id"`
	Type      string     `gorm:"not null" json:"type"`
	Message   string     `gorm:"not null" json:"message"`
	ReadAt    *time.Time `json:"read_at"`
	CreatedAt time.Time  `json:"created_at"`
}