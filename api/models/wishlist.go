package models

type Wishlist struct {
	ID       uint   `json:"id"`
	UserID   uint   `gorm:"not null;index" json:"user_id"`
	Name     string `gorm:"not null" json:"name"`
	Price    int64  `gorm:"not null" json:"price"`
	Priority int    `gorm:"not null" json:"priority"`
	Status   string `gorm:"not null;default:active" json:"status"`
}