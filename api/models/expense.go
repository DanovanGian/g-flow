package models

import "time"

type Expense struct {
	ID            uint      `json:"id"`
	BudgetID      uint      `gorm:"not null;index" json:"budget_id"`
	Amount        int64     `gorm:"not null" json:"amount"`
	Note          string    `json:"note"`
	SpentAt       time.Time `gorm:"not null" json:"spent_at"`
	ProofURL      *string   `json:"proof_url"`
	NoProofReason *string   `json:"no_proof_reason"`
	Lat           *float64  `json:"lat"`
	Lng           *float64  `json:"lng"`
}