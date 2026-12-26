package models

type Segment struct {
	ID       uint   `json:"id"`
	UserID   uint   `gorm:"not null" json:"user_id"`
	Name     string `gorm:"not null" json:"name"`
	IsActive bool   `gorm:"not null;default:true" json:"is_active"`

	Budgets []Budget `json:"-"`
}