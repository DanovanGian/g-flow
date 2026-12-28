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

type InvoiceHandler struct {
	DB *gorm.DB
}

type invoiceInput struct {
	Number  string `json:"number" binding:"required,max=40"`
	Party   string `json:"party" binding:"required,max=100"`
	Type    string `json:"type" binding:"required"`
	Amount  int64  `json:"amount" binding:"required,gt=0"`
	DueDate string `json:"due_date" binding:"required"`
	Note    string `json:"note" binding:"max=500"`
}

func parseInvoiceInput(c *gin.Context) (invoiceInput, time.Time, error) {
	var in invoiceInput
	if err := c.ShouldBindJSON(&in); err != nil {
		return in, time.Time{}, httpError{http.StatusBadRequest, err.Error()}
	}
	if in.Type != "payable" && in.Type != "receivable" {
		return in, time.Time{}, httpError{http.StatusBadRequest, "jenis invoice tidak valid"}
	}
	dueDate, err := time.Parse("2006-01-02", in.DueDate)
	if err != nil {
		return in, time.Time{}, httpError{http.StatusBadRequest, "tanggal jatuh tempo tidak valid"}
	}
	return in, dueDate, nil
}

func findInvoice(db *gorm.DB, c *gin.Context) (models.Invoice, error) {
	var invoice models.Invoice
	if err := db.Where("id = ? AND user_id = ?", c.Param("id"), c.GetUint("user_id")).First(&invoice).Error; err != nil {
		return invoice, httpError{http.StatusNotFound, "invoice tidak ditemukan"}
	}
	return invoice, nil
}

func (h *InvoiceHandler) List(c *gin.Context) {
	items := []models.Invoice{}
	if err := h.DB.Where("user_id = ?", c.GetUint("user_id")).Order("due_date, id").Find(&items).Error; err != nil {
		respondError(c, err)
		return
	}
	c.JSON(http.StatusOK, items)
}

func (h *InvoiceHandler) Create(c *gin.Context) {
	in, dueDate, err := parseInvoiceInput(c)
	if err != nil {
		respondError(c, err)
		return
	}
	item := models.Invoice{
		UserID:  c.GetUint("user_id"),
		Number:  in.Number,
		Party:   in.Party,
		Type:    in.Type,
		Amount:  in.Amount,
		DueDate: dueDate,
		Status:  "open",
		Note:    in.Note,
	}
	if err := h.DB.Create(&item).Error; err != nil {
		respondError(c, err)
		return
	}
	c.JSON(http.StatusCreated, item)
}

func (h *InvoiceHandler) Update(c *gin.Context) {
	in, dueDate, err := parseInvoiceInput(c)
	if err != nil {
		respondError(c, err)
		return
	}
	err = h.DB.Transaction(func(tx *gorm.DB) error {
		var item models.Invoice
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).
			Where("id = ? AND user_id = ?", c.Param("id"), c.GetUint("user_id")).First(&item).Error; err != nil {
			return httpError{http.StatusNotFound, "invoice tidak ditemukan"}
		}
		if item.Status == "paid" {
			return httpError{http.StatusConflict, "invoice lunas tidak dapat diubah"}
		}
		return tx.Model(&item).Updates(map[string]any{
			"number": in.Number, "party": in.Party, "type": in.Type,
			"amount": in.Amount, "due_date": dueDate, "note": in.Note,
		}).Error
	})
	if err != nil {
		respondError(c, err)
		return
	}
	c.Status(http.StatusNoContent)
}

func (h *InvoiceHandler) SetStatus(c *gin.Context) {
	var in struct {
		Status   string `json:"status" binding:"required,oneof=paid"`
		BudgetID *uint  `json:"budget_id"`
	}
	if err := c.ShouldBindJSON(&in); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	err := h.DB.Transaction(func(tx *gorm.DB) error {
		var item models.Invoice
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).
			Where("id = ? AND user_id = ?", c.Param("id"), c.GetUint("user_id")).
			First(&item).Error; err != nil {
			return httpError{http.StatusNotFound, "invoice tidak ditemukan"}
		}
		if item.Status == "paid" {
			return httpError{http.StatusConflict, "invoice ini sudah lunas"}
		}

		now := time.Now()
		var recordID uint
		recordType := "income"
		if item.Type == "receivable" {
			period := models.Period{
				UserID: c.GetUint("user_id"),
				Month:  int(now.Month()),
				Year:   now.Year(),
			}
			if err := tx.Where(models.Period{UserID: period.UserID, Month: period.Month, Year: period.Year}).
				FirstOrCreate(&period).Error; err != nil {
				return err
			}
			if period.Status != "open" {
				return errPeriodClosed
			}
			income := models.Income{
				PeriodID: period.ID, Amount: item.Amount,
				Note: "Invoice " + item.Number + " · " + item.Party, ReceivedAt: now,
			}
			if err := tx.Create(&income).Error; err != nil {
				return err
			}
			recordID = income.ID
		} else {
			if in.BudgetID == nil || *in.BudgetID == 0 {
				return httpError{http.StatusBadRequest, "pilih anggaran untuk mencatat pembayaran invoice"}
			}
			var budget models.Budget
			if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).First(&budget, *in.BudgetID).Error; err != nil {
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
			reason := "Dicatat dari invoice " + item.Number
			expense := models.Expense{
				BudgetID: budget.ID, Amount: item.Amount, Note: item.Party,
				SpentAt: now, NoProofReason: &reason,
			}
			if err := tx.Create(&expense).Error; err != nil {
				return err
			}
			if err := services.CheckBudget(tx, period.UserID, budget, expense.Amount); err != nil {
				return err
			}
			recordID = expense.ID
			recordType = "expense"
		}

		return tx.Model(&item).Updates(map[string]any{
			"status": "paid", "paid_at": now,
			"payment_record_type": recordType, "payment_record_id": recordID,
		}).Error
	})
	if err != nil {
		respondError(c, err)
		return
	}
	c.Status(http.StatusNoContent)
}

func (h *InvoiceHandler) Delete(c *gin.Context) {
	err := h.DB.Transaction(func(tx *gorm.DB) error {
		var item models.Invoice
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).
			Where("id = ? AND user_id = ?", c.Param("id"), c.GetUint("user_id")).First(&item).Error; err != nil {
			return httpError{http.StatusNotFound, "invoice tidak ditemukan"}
		}
		if item.Status == "paid" {
			return httpError{http.StatusConflict, "invoice lunas tidak dapat dihapus"}
		}
		return tx.Delete(&item).Error
	})
	if err != nil {
		respondError(c, err)
		return
	}
	c.Status(http.StatusNoContent)
}
