package models

import "time"

type User struct {
	ID           uint      `json:"id"`
	Name         string    `gorm:"not null" json:"name"`
	Email        string    `gorm:"not null;uniqueIndex" json:"email"`
	PasswordHash string    `gorm:"not null" json:"-"`
	CreatedAt    time.Time `json:"created_at"`

	Periods       []Period       `json:"-"`
	Segments      []Segment      `json:"-"`
	SavingsTxs    []SavingsTx    `json:"-"`
	Wishlists     []Wishlist     `json:"-"`
	Notifications []Notification `json:"-"`
}