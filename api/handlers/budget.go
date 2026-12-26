package handlers

import (
	"net/http"

	"github.com/DanovanGian/g-flow/api/models"
	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

type BudgetHandler struct {
	DB *gorm.DB
}

// Set membuat atau mengubah jatah satu segmen pada satu periode.
func (h *BudgetHandler) Set(c *gin.Context) {
	var in struct {
		SegmentID uint  `json:"segment_id" binding:"required"`
		Allocated int64 `json:"allocated" binding:"required,gt=0"`
	}
	if err := c.ShouldBindJSON(&in); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	var budget models.Budget
	err := h.DB.Transaction(func(tx *gorm.DB) error {
		// Kunci baris periode supaya dua request tidak melewati batas bersamaan.
		period, err := findPeriod(tx.Clauses(clause.Locking{Strength: "UPDATE"}), c)
		if err != nil {
			return err
		}
		if period.Status != "open" {
			return errPeriodClosed
		}

		var count int64
		if err := tx.Model(&models.Segment{}).
			Where("id = ? AND user_id = ? AND is_active", in.SegmentID, c.GetUint("user_id")).
			Count(&count).Error; err != nil {
			return err
		}
		if count == 0 {
			return httpError{http.StatusNotFound, "segmen tidak ditemukan"}
		}

		var income, others int64
		if err := tx.Model(&models.Income{}).Where("period_id = ?", period.ID).
			Select("COALESCE(SUM(amount), 0)").Scan(&income).Error; err != nil {
			return err
		}
		if err := tx.Model(&models.Budget{}).Where("period_id = ? AND segment_id <> ?", period.ID, in.SegmentID).
			Select("COALESCE(SUM(allocated), 0)").Scan(&others).Error; err != nil {
			return err
		}
		if others+in.Allocated > income {
			return httpError{http.StatusBadRequest, "alokasi melebihi total pemasukan"}
		}

		return tx.Where(models.Budget{PeriodID: period.ID, SegmentID: in.SegmentID}).
			Assign(models.Budget{Allocated: in.Allocated}).
			FirstOrCreate(&budget).Error
	})
	if err != nil {
		respondError(c, err)
		return
	}
	c.JSON(http.StatusOK, budget)
}
