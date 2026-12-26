package services

import (
	"fmt"

	"github.com/DanovanGian/g-flow/api/models"
	"gorm.io/gorm"
)

// CheckBudget membuat notifikasi saat pengeluaran baru melewati ambang tertentu.
func CheckBudget(tx *gorm.DB, userID uint, budget models.Budget, amount int64) error {
	var spent int64
	if err := tx.Model(&models.Expense{}).Where("budget_id = ?", budget.ID).
		Select("COALESCE(SUM(amount), 0)").Scan(&spent).Error; err != nil {
		return err
	}

	var segment models.Segment
	if err := tx.First(&segment, budget.SegmentID).Error; err != nil {
		return err
	}

	before := spent - amount
	for _, t := range []int64{100, 80, 50} {
		limit := t * budget.Allocated
		if before*100 < limit && spent*100 >= limit {
			return tx.Create(&models.Notification{
				UserID:   userID,
				BudgetID: &budget.ID,
				Type:     fmt.Sprintf("budget_%d", t),
				Message:  fmt.Sprintf("Pengeluaran %s sudah mencapai %d%% dari jatah", segment.Name, t),
			}).Error
		}
	}
	return nil
}
