package handlers

import (
	"errors"
	"net/http"

	"github.com/DanovanGian/g-flow/api/models"
	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

type PeriodHandler struct {
	DB *gorm.DB
}

type httpError struct {
	code int
	msg  string
}

func (e httpError) Error() string { return e.msg }

var (
	errPeriodNotFound = httpError{http.StatusNotFound, "periode tidak ditemukan"}
	errPeriodClosed   = httpError{http.StatusConflict, "periode sudah ditutup"}
)

func respondError(c *gin.Context, err error) {
	var he httpError
	if errors.As(err, &he) {
		c.JSON(he.code, gin.H{"error": he.msg})
		return
	}
	c.JSON(http.StatusInternalServerError, gin.H{"error": "terjadi kesalahan"})
}

func findPeriod(db *gorm.DB, c *gin.Context) (models.Period, error) {
	var period models.Period
	err := db.Where("id = ? AND user_id = ?", c.Param("id"), c.GetUint("user_id")).First(&period).Error
	if err != nil {
		return period, errPeriodNotFound
	}
	return period, nil
}

func (h *PeriodHandler) List(c *gin.Context) {
	periods := []models.Period{}
	if err := h.DB.Where("user_id = ?", c.GetUint("user_id")).Order("year desc, month desc").Find(&periods).Error; err != nil {
		respondError(c, err)
		return
	}
	c.JSON(http.StatusOK, periods)
}

func (h *PeriodHandler) Create(c *gin.Context) {
	var in struct {
		Month int `json:"month" binding:"required,min=1,max=12"`
		Year  int `json:"year" binding:"required,min=2000,max=2100"`
	}
	if err := c.ShouldBindJSON(&in); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	period := models.Period{UserID: c.GetUint("user_id"), Month: in.Month, Year: in.Year}
	if err := h.DB.Create(&period).Error; err != nil {
		c.JSON(http.StatusConflict, gin.H{"error": "gagal membuat, periode mungkin sudah ada"})
		return
	}
	c.JSON(http.StatusCreated, period)
}

func (h *PeriodHandler) Detail(c *gin.Context) {
	period, err := findPeriod(h.DB.Preload("Budgets.Expenses").Preload("Incomes"), c)
	if err != nil {
		respondError(c, err)
		return
	}

	var income, allocated int64
	for _, i := range period.Incomes {
		income += i.Amount
	}
	for _, b := range period.Budgets {
		allocated += b.Allocated
	}

	c.JSON(http.StatusOK, gin.H{
		"period":          period,
		"total_income":    income,
		"total_allocated": allocated,
		"unallocated":     income - allocated,
	})
}
