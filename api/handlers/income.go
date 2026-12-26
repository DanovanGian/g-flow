package handlers

import (
	"net/http"
	"time"

	"github.com/DanovanGian/g-flow/api/models"
	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

type IncomeHandler struct {
	DB *gorm.DB
}

func (h *IncomeHandler) Create(c *gin.Context) {
	var in struct {
		Amount     int64     `json:"amount" binding:"required,gt=0"`
		Note       string    `json:"note"`
		ReceivedAt time.Time `json:"received_at"`
	}
	if err := c.ShouldBindJSON(&in); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	period, err := findPeriod(h.DB, c)
	if err != nil {
		respondError(c, err)
		return
	}
	if period.Status != "open" {
		respondError(c, errPeriodClosed)
		return
	}
	if in.ReceivedAt.IsZero() {
		in.ReceivedAt = time.Now()
	}

	income := models.Income{PeriodID: period.ID, Amount: in.Amount, Note: in.Note, ReceivedAt: in.ReceivedAt}
	if err := h.DB.Create(&income).Error; err != nil {
		respondError(c, err)
		return
	}
	c.JSON(http.StatusCreated, income)
}
