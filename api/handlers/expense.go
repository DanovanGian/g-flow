package handlers

import (
	"crypto/rand"
	"encoding/hex"
	"errors"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"time"

	"github.com/DanovanGian/g-flow/api/models"
	"github.com/DanovanGian/g-flow/api/services"
	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

type ExpenseHandler struct {
	DB *gorm.DB
}

const uploadDir = "uploads"

var proofTypes = map[string]string{
	"image/jpeg":      ".jpg",
	"image/png":       ".png",
	"application/pdf": ".pdf",
}

func findBudget(db *gorm.DB, c *gin.Context) (models.Budget, models.Period, error) {
	var budget models.Budget
	var period models.Period
	notFound := httpError{http.StatusNotFound, "anggaran tidak ditemukan"}

	if err := db.Where("id = ?", c.Param("id")).First(&budget).Error; err != nil {
		return budget, period, notFound
	}
	if err := db.Session(&gorm.Session{NewDB: true}).Where("id = ? AND user_id = ?", budget.PeriodID, c.GetUint("user_id")).First(&period).Error; err != nil {
		return budget, period, notFound
	}
	return budget, period, nil
}

// saveProof mengembalikan nama file, atau string kosong jika tidak ada bukti.
func saveProof(c *gin.Context) (string, error) {
	file, err := c.FormFile("proof")
	if errors.Is(err, http.ErrMissingFile) || errors.Is(err, http.ErrNotMultipart) {
		return "", nil
	}
	if err != nil {
		return "", httpError{http.StatusBadRequest, "gagal membaca bukti"}
	}
	if file.Size > 5<<20 {
		return "", httpError{http.StatusBadRequest, "ukuran bukti maksimal 5 MB"}
	}

	f, err := file.Open()
	if err != nil {
		return "", err
	}
	defer f.Close()

	head := make([]byte, 512)
	n, err := f.Read(head)
	if err != nil && err != io.EOF {
		return "", err
	}
	ext, ok := proofTypes[http.DetectContentType(head[:n])]
	if !ok {
		return "", httpError{http.StatusBadRequest, "bukti harus JPG, PNG, atau PDF"}
	}

	random := make([]byte, 16)
	if _, err := rand.Read(random); err != nil {
		return "", err
	}
	name := hex.EncodeToString(random) + ext

	if err := os.MkdirAll(uploadDir, 0o755); err != nil {
		return "", err
	}
	return name, c.SaveUploadedFile(file, filepath.Join(uploadDir, name))
}

func (h *ExpenseHandler) Create(c *gin.Context) {
	c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, 6<<20)

	var in struct {
		Amount        int64     `form:"amount" binding:"required,gt=0"`
		Note          string    `form:"note"`
		SpentAt       time.Time `form:"spent_at" time_format:"2006-01-02T15:04:05Z07:00"`
		NoProofReason string    `form:"no_proof_reason"`
		Lat           *float64  `form:"lat" binding:"omitempty,min=-90,max=90"`
		Lng           *float64  `form:"lng" binding:"omitempty,min=-180,max=180"`
	}
	if err := c.ShouldBind(&in); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	proof, err := saveProof(c)
	if err != nil {
		respondError(c, err)
		return
	}
	reason := strings.TrimSpace(in.NoProofReason)
	if proof == "" && reason == "" {
		respondError(c, httpError{http.StatusBadRequest, "unggah bukti atau isi alasan tanpa bukti"})
		return
	}
	if in.SpentAt.IsZero() {
		in.SpentAt = time.Now()
	}

	expense := models.Expense{Amount: in.Amount, Note: in.Note, SpentAt: in.SpentAt, Lat: in.Lat, Lng: in.Lng}
	if proof != "" {
		expense.ProofURL = &proof
	} else {
		expense.NoProofReason = &reason
	}

	err = h.DB.Transaction(func(tx *gorm.DB) error {
		budget, period, err := findBudget(tx.Clauses(clause.Locking{Strength: "UPDATE"}), c)
		if err != nil {
			return err
		}
		if period.Status != "open" {
			return errPeriodClosed
		}

		expense.BudgetID = budget.ID
		if err := tx.Create(&expense).Error; err != nil {
			return err
		}
		return services.CheckBudget(tx, period.UserID, budget, expense.Amount)
	})
	if err != nil {
		if proof != "" {
			os.Remove(filepath.Join(uploadDir, proof))
		}
		respondError(c, err)
		return
	}
	c.JSON(http.StatusCreated, expense)
}

func (h *ExpenseHandler) List(c *gin.Context) {
	budget, _, err := findBudget(h.DB, c)
	if err != nil {
		respondError(c, err)
		return
	}
	expenses := []models.Expense{}
	if err := h.DB.Where("budget_id = ?", budget.ID).Order("spent_at desc").Find(&expenses).Error; err != nil {
		respondError(c, err)
		return
	}
	c.JSON(http.StatusOK, expenses)
}

func (h *ExpenseHandler) Proof(c *gin.Context) {
	var expense models.Expense
	err := h.DB.Joins("JOIN budgets ON budgets.id = expenses.budget_id").
		Joins("JOIN periods ON periods.id = budgets.period_id").
		Where("expenses.id = ? AND periods.user_id = ?", c.Param("id"), c.GetUint("user_id")).
		First(&expense).Error
	if err != nil || expense.ProofURL == nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "bukti tidak ditemukan"})
		return
	}
	c.File(filepath.Join(uploadDir, filepath.Base(*expense.ProofURL)))
}
