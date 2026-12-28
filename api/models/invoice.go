package models

import "time"

type Invoice struct {
	ID                uint       `json:"id"`
	UserID            uint       `gorm:"not null;index" json:"user_id"`
	Number            string     `gorm:"not null" json:"number"`
	Party             string     `gorm:"not null" json:"party"`
	Type              string     `gorm:"not null" json:"type"`
	Amount            int64      `gorm:"not null" json:"amount"`
	DueDate           time.Time  `gorm:"not null;index" json:"due_date"`
	Status            string     `gorm:"not null;default:open" json:"status"`
	Note              string     `json:"note"`
	PaidAt            *time.Time `json:"paid_at"`
	PaymentRecordType *string    `json:"payment_record_type"`
	PaymentRecordID   *uint      `json:"payment_record_id"`
	CreatedAt         time.Time  `json:"created_at"`
	UpdatedAt         time.Time  `json:"updated_at"`
}
