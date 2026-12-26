package handlers

import (
	"net/http"

	"github.com/DanovanGian/g-flow/api/models"
	"github.com/DanovanGian/g-flow/api/services"
	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

type SavingsHandler struct {
	DB *gorm.DB
}

func (h *SavingsHandler) Close(c *gin.Context) {
	var total int64
	err := h.DB.Transaction(func(tx *gorm.DB) error {
		period, err := findPeriod(tx.Clauses(clause.Locking{Strength: "UPDATE"}), c)
		if err != nil {
			return err
		}
		if period.Status != "open" {
			return errPeriodClosed
		}
		total, err = services.ClosePeriod(tx, period)
		return err
	})
	if err != nil {
		respondError(c, err)
		return
	}
	c.JSON(http.StatusOK, gin.H{"added_to_savings": total})
}

func (h *SavingsHandler) Get(c *gin.Context) {
	items := []models.SavingsTx{}
	if err := h.DB.Where("user_id = ?", c.GetUint("user_id")).Order("created_at desc").Find(&items).Error; err != nil {
		respondError(c, err)
		return
	}
	var balance int64
	for _, t := range items {
		balance += t.Amount
	}
	c.JSON(http.StatusOK, gin.H{"balance": balance, "transactions": items})
}
