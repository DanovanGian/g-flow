package services

import (
	"github.com/DanovanGian/g-flow/api/models"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

// ClosePeriod memindahkan sisa (atau minus) ke tabungan lalu menutup periode.
// Harus dipanggil di dalam transaksi.
func ClosePeriod(tx *gorm.DB, period models.Period) (int64, error) {
	var budgets []models.Budget
	if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).
		Where("period_id = ?", period.ID).Find(&budgets).Error; err != nil {
		return 0, err
	}

	var income int64
	if err := tx.Model(&models.Income{}).Where("period_id = ?", period.ID).
		Select("COALESCE(SUM(amount), 0)").Scan(&income).Error; err != nil {
		return 0, err
	}

	var entries []models.SavingsTx
	var allocated, total int64

	add := func(kind string, budgetID *uint, amount int64) {
		entries = append(entries, models.SavingsTx{
			UserID:   period.UserID,
			PeriodID: &period.ID,
			BudgetID: budgetID,
			Type:     kind,
			Amount:   amount,
		})
		total += amount
	}

	for _, b := range budgets {
		var spent int64
		if err := tx.Model(&models.Expense{}).Where("budget_id = ?", b.ID).
			Select("COALESCE(SUM(amount), 0)").Scan(&spent).Error; err != nil {
			return 0, err
		}
		allocated += b.Allocated

		id := b.ID
		if rest := b.Allocated - spent; rest > 0 {
			add("sweep", &id, rest)
		} else if rest < 0 {
			add("deficit", &id, rest)
		}
	}

	if free := income - allocated; free > 0 {
		add("unallocated", nil, free)
	}

	if len(entries) > 0 {
		if err := tx.Create(&entries).Error; err != nil {
			return 0, err
		}
	}
	if err := NotifyClose(tx, period, total); err != nil {
		return 0, err
	}
	return total, tx.Model(&period).Update("status", "closed").Error
}
