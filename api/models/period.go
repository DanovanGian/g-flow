package models

type Period struct {
	ID     uint   `json:"id"`
	UserID uint   `gorm:"not null;uniqueIndex:idx_period" json:"user_id"`
	Month  int    `gorm:"not null;uniqueIndex:idx_period" json:"month"`
	Year   int    `gorm:"not null;uniqueIndex:idx_period" json:"year"`
	Status string `gorm:"not null;default:open" json:"status"`

	Budgets    []Budget    `json:"budgets,omitempty"`
	Incomes    []Income    `json:"incomes,omitempty"`
	SavingsTxs []SavingsTx `json:"-"`
}