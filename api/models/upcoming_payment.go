package models

import "time"

type UpcomingPayment struct {
	ID            uint       `json:"id"`
	UserID        uint       `gorm:"not null;index" json:"user_id"`
	Title         string     `gorm:"not null" json:"title"`
	Amount        int64      `gorm:"not null" json:"amount"`
	DueDate       time.Time  `gorm:"not null;index" json:"due_date"`
	DayOfMonth    int        `gorm:"not null;default:1" json:"day_of_month"`
	Frequency     string     `gorm:"not null;default:once" json:"frequency"`
	Status        string     `gorm:"not null;default:pending" json:"status"`
	Note          string     `json:"note"`
	LastPaidAt    *time.Time `json:"last_paid_at"`
	LastExpenseID *uint      `json:"last_expense_id"`
	CreatedAt     time.Time  `json:"created_at"`
	UpdatedAt     time.Time  `json:"updated_at"`
}
