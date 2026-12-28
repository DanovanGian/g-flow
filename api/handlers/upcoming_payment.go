package handlers

import (
	"net/http"
	"time"

	"github.com/DanovanGian/g-flow/api/models"
	"github.com/DanovanGian/g-flow/api/services"
	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

type UpcomingPaymentHandler struct {
	DB *gorm.DB
}

type upcomingPaymentInput struct {
	Title     string `json:"title" binding:"required,max=100"`
	Amount    int64  `json:"amount" binding:"required,gt=0"`
	DueDate   string `json:"due_date" binding:"required"`
	Frequency string `json:"frequency" binding:"required,oneof=once monthly"`
	Note      string `json:"note" binding:"max=500"`
}

func parseUpcomingPaymentInput(c *gin.Context) (upcomingPaymentInput, time.Time, error) {
	var in upcomingPaymentInput
	if err := c.ShouldBindJSON(&in); err != nil {
		return in, time.Time{}, httpError{http.StatusBadRequest, err.Error()}
	}
	dueDate, err := time.Parse("2006-01-02", in.DueDate)
	if err != nil {
		return in, time.Time{}, httpError{http.StatusBadRequest, "tanggal jatuh tempo tidak valid"}
	}
	return in, dueDate, nil
}

func findUpcomingPayment(db *gorm.DB, c *gin.Context) (models.UpcomingPayment, error) {
	var item models.UpcomingPayment
	if err := db.Where("id = ? AND user_id = ?", c.Param("id"), c.GetUint("user_id")).First(&item).Error; err != nil {
		return item, httpError{http.StatusNotFound, "pembayaran terjadwal tidak ditemukan"}
	}
	return item, nil
}

func (h *UpcomingPaymentHandler) List(c *gin.Context) {
	items := []models.UpcomingPayment{}
	if err := h.DB.Where("user_id = ?", c.GetUint("user_id")).Order("due_date, id").Find(&items).Error; err != nil {
		respondError(c, err)
		return
	}
	c.JSON(http.StatusOK, items)
}

func (h *UpcomingPaymentHandler) Create(c *gin.Context) {
	in, dueDate, err := parseUpcomingPaymentInput(c)
	if err != nil {
		respondError(c, err)
		return
	}
	item := models.UpcomingPayment{
		UserID: c.GetUint("user_id"), Title: in.Title, Amount: in.Amount,
		DueDate: dueDate, DayOfMonth: dueDate.Day(), Frequency: in.Frequency, Status: "pending", Note: in.Note,
	}
	if err := h.DB.Create(&item).Error; err != nil {
		respondError(c, err)
		return
	}
	c.JSON(http.StatusCreated, item)
}

func (h *UpcomingPaymentHandler) Update(c *gin.Context) {
	in, dueDate, err := parseUpcomingPaymentInput(c)
	if err != nil {
		respondError(c, err)
		return
	}
	err = h.DB.Transaction(func(tx *gorm.DB) error {
		var item models.UpcomingPayment
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).
			Where("id = ? AND user_id = ?", c.Param("id"), c.GetUint("user_id")).First(&item).Error; err != nil {
			return httpError{http.StatusNotFound, "pembayaran terjadwal tidak ditemukan"}
		}
		if item.Status == "completed" {
			return httpError{http.StatusConflict, "pembayaran yang selesai tidak dapat diubah"}
		}
		return tx.Model(&item).Updates(map[string]any{
			"title": in.Title, "amount": in.Amount, "due_date": dueDate, "day_of_month": dueDate.Day(),
			"frequency": in.Frequency, "note": in.Note,
		}).Error
	})
	if err != nil {
		respondError(c, err)
		return
	}
	c.Status(http.StatusNoContent)
}

func nextMonthlyDate(date time.Time, dayOfMonth int) time.Time {
	firstOfNextMonth := time.Date(date.Year(), date.Month()+1, 1, 0, 0, 0, 0, date.Location())
	lastDay := time.Date(firstOfNextMonth.Year(), firstOfNextMonth.Month()+1, 0, 0, 0, 0, 0, date.Location()).Day()
	if dayOfMonth < 1 || dayOfMonth > 31 {
		dayOfMonth = date.Day()
	}
	day := min(dayOfMonth, lastDay)
	return time.Date(firstOfNextMonth.Year(), firstOfNextMonth.Month(), day, 0, 0, 0, 0, date.Location())
}

func (h *UpcomingPaymentHandler) Complete(c *gin.Context) {
	var in struct {
		BudgetID uint `json:"budget_id" binding:"required"`
	}
	if err := c.ShouldBindJSON(&in); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	err := h.DB.Transaction(func(tx *gorm.DB) error {
		var item models.UpcomingPayment
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).
			Where("id = ? AND user_id = ?", c.Param("id"), c.GetUint("user_id")).First(&item).Error; err != nil {
			return httpError{http.StatusNotFound, "pembayaran terjadwal tidak ditemukan"}
		}
		if item.Status != "pending" {
			return httpError{http.StatusConflict, "pembayaran ini sudah selesai"}
		}

		var budget models.Budget
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).First(&budget, in.BudgetID).Error; err != nil {
			return httpError{http.StatusNotFound, "anggaran tidak ditemukan"}
		}
		var period models.Period
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).
			Where("id = ? AND user_id = ?", budget.PeriodID, c.GetUint("user_id")).First(&period).Error; err != nil {
			return httpError{http.StatusNotFound, "anggaran tidak ditemukan"}
		}
		if period.Status != "open" {
			return errPeriodClosed
		}

		now := time.Now()
		reason := "Dicatat dari pembayaran terjadwal: " + item.Title
		expense := models.Expense{
			BudgetID: budget.ID, Amount: item.Amount, Note: item.Title,
			SpentAt: now, NoProofReason: &reason,
		}
		if err := tx.Create(&expense).Error; err != nil {
			return err
		}
		if err := services.CheckBudget(tx, period.UserID, budget, expense.Amount); err != nil {
			return err
		}

		updates := map[string]any{"last_paid_at": now, "last_expense_id": expense.ID}
		if item.Frequency == "monthly" {
			updates["due_date"] = nextMonthlyDate(item.DueDate, item.DayOfMonth)
		} else {
			updates["status"] = "completed"
		}
		return tx.Model(&item).Updates(updates).Error
	})
	if err != nil {
		respondError(c, err)
		return
	}
	c.Status(http.StatusNoContent)
}

func (h *UpcomingPaymentHandler) Delete(c *gin.Context) {
	err := h.DB.Transaction(func(tx *gorm.DB) error {
		var item models.UpcomingPayment
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).
			Where("id = ? AND user_id = ?", c.Param("id"), c.GetUint("user_id")).First(&item).Error; err != nil {
			return httpError{http.StatusNotFound, "pembayaran terjadwal tidak ditemukan"}
		}
		return tx.Delete(&item).Error
	})
	if err != nil {
		respondError(c, err)
		return
	}
	c.Status(http.StatusNoContent)
}
