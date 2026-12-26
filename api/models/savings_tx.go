package models

import "time"

type SavingsTx struct {
	ID        uint      `json:"id"`
	UserID    uint      `gorm:"not null;index" json:"user_id"`
	PeriodID  *uint     `json:"period_id"`
	BudgetID  *uint     `json:"budget_id"`
	Type      string    `gorm:"not null" json:"type"` // sweep, deficit, purchase, unallocated
	Amount    int64     `gorm:"not null" json:"amount"`
	CreatedAt time.Time `json:"created_at"`
}

func (SavingsTx) TableName() string { return "savings_tx" }