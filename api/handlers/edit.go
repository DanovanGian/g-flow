package handlers

import (
	"net/http"
	"os"
	"path/filepath"

	"github.com/DanovanGian/g-flow/api/models"
	"github.com/DanovanGian/g-flow/api/services"
	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

type amountInput struct {
	Amount int64  `json:"amount" binding:"required,gt=0"`
	Note   string `json:"note"`
}

var forUpdate = clause.Locking{Strength: "UPDATE"}

// lockExpense mengunci anggaran terkait lalu memastikan milik user dan periodenya buka.
func lockExpense(tx *gorm.DB, c *gin.Context) (models.Expense, models.Budget, models.Period, error) {
	var expense models.Expense
	var budget models.Budget
	var period models.Period
	notFound := httpError{http.StatusNotFound, "pengeluaran tidak ditemukan"}

	if err := tx.First(&expense, "id = ?", c.Param("id")).Error; err != nil {
		return expense, budget, period, notFound
	}
	if err := tx.Clauses(forUpdate).First(&budget, expense.BudgetID).Error; err != nil {
		return expense, budget, period, notFound
	}
	if err := tx.Where("id = ? AND user_id = ?", budget.PeriodID, c.GetUint("user_id")).First(&period).Error; err != nil {
		return expense, budget, period, notFound
	}
	if period.Status != "open" {
		return expense, budget, period, errPeriodClosed
	}
	if err := tx.First(&expense, expense.ID).Error; err != nil {
		return expense, budget, period, notFound
	}
	return expense, budget, period, nil
}

func (h *ExpenseHandler) Update(c *gin.Context) {
	var in amountInput
	if err := c.ShouldBindJSON(&in); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	err := h.DB.Transaction(func(tx *gorm.DB) error {
		expense, budget, period, err := lockExpense(tx, c)
		if err != nil {
			return err
		}
		diff := in.Amount - expense.Amount
		if err := tx.Model(&expense).Updates(map[string]any{"amount": in.Amount, "note": in.Note}).Error; err != nil {
			return err
		}
		return services.CheckBudget(tx, period.UserID, budget, diff)
	})
	if err != nil {
		respondError(c, err)
		return
	}
	c.Status(http.StatusNoContent)
}

func (h *ExpenseHandler) Delete(c *gin.Context) {
	var proof *string
	err := h.DB.Transaction(func(tx *gorm.DB) error {
		expense, _, _, err := lockExpense(tx, c)
		if err != nil {
			return err
		}
		proof = expense.ProofURL
		return tx.Delete(&expense).Error
	})
	if err != nil {
		respondError(c, err)
		return
	}
	if proof != nil {
		os.Remove(filepath.Join(uploadDir, filepath.Base(*proof)))
	}
	c.Status(http.StatusNoContent)
}

// changeIncome mengubah atau menghapus (amount 0) pemasukan,
// dengan syarat total pemasukan tetap menutupi alokasi.
func (h *IncomeHandler) changeIncome(c *gin.Context, amount int64, note string) {
	err := h.DB.Transaction(func(tx *gorm.DB) error {
		notFound := httpError{http.StatusNotFound, "pemasukan tidak ditemukan"}

		var income models.Income
		if err := tx.First(&income, "id = ?", c.Param("id")).Error; err != nil {
			return notFound
		}
		var period models.Period
		if err := tx.Clauses(forUpdate).Where("id = ? AND user_id = ?", income.PeriodID, c.GetUint("user_id")).
			First(&period).Error; err != nil {
			return notFound
		}
		if period.Status != "open" {
			return errPeriodClosed
		}

		var others, allocated int64
		if err := tx.Model(&models.Income{}).Where("period_id = ? AND id <> ?", period.ID, income.ID).
			Select("COALESCE(SUM(amount), 0)").Scan(&others).Error; err != nil {
			return err
		}
		if err := tx.Model(&models.Budget{}).Where("period_id = ?", period.ID).
			Select("COALESCE(SUM(allocated), 0)").Scan(&allocated).Error; err != nil {
			return err
		}
		if others+amount < allocated {
			return httpError{http.StatusBadRequest, "pemasukan jadi lebih kecil dari alokasi, kurangi jatah dulu"}
		}

		if amount == 0 {
			return tx.Delete(&income).Error
		}
		return tx.Model(&income).Updates(map[string]any{"amount": amount, "note": note}).Error
	})
	if err != nil {
		respondError(c, err)
		return
	}
	c.Status(http.StatusNoContent)
}

func (h *IncomeHandler) Update(c *gin.Context) {
	var in amountInput
	if err := c.ShouldBindJSON(&in); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	h.changeIncome(c, in.Amount, in.Note)
}

func (h *IncomeHandler) Delete(c *gin.Context) {
	h.changeIncome(c, 0, "")
}
