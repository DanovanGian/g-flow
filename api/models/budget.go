package models

type Budget struct {
	ID        uint  `json:"id"`
	PeriodID  uint  `gorm:"not null;uniqueIndex:idx_budget" json:"period_id"`
	SegmentID uint  `gorm:"not null;uniqueIndex:idx_budget" json:"segment_id"`
	Allocated int64 `gorm:"not null" json:"allocated"`

	Expenses      []Expense      `json:"expenses,omitempty"`
	SavingsTxs    []SavingsTx    `json:"-"`
	Notifications []Notification `json:"-"`
}