package handlers

import (
	"net/http"
	"time"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

type transaction struct {
	ID       string    `json:"id"`
	Type     string    `json:"type"`
	Category string    `json:"category"`
	Note     string    `json:"note"`
	Amount   int64     `json:"amount"`
	Date     time.Time `json:"date"`
	HasProof bool      `json:"has_proof"`
}

const transactionsSQL = `
SELECT 'income-' || i.id AS id, 'income' AS type, 'Pemasukan' AS category, i.note AS note, i.amount AS amount, i.received_at AS date, false AS has_proof
FROM incomes i JOIN periods p ON p.id = i.period_id
WHERE p.user_id = @user
UNION ALL
SELECT 'expense-' || e.id, 'expense', s.name, e.note, e.amount, e.spent_at, e.proof_url IS NOT NULL
FROM expenses e
JOIN budgets b ON b.id = e.budget_id
JOIN periods p ON p.id = b.period_id
JOIN segments s ON s.id = b.segment_id
WHERE p.user_id = @user
UNION ALL
SELECT 'purchase-' || id, 'expense', 'Wishlist', 'Beli wishlist', -amount, created_at, false
FROM savings_tx
WHERE user_id = @user AND type = 'purchase'
ORDER BY date DESC`

func Transactions(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		items := []transaction{}
		err := db.Raw(transactionsSQL, map[string]any{"user": c.GetUint("user_id")}).Scan(&items).Error
		if err != nil {
			respondError(c, err)
			return
		}
		c.JSON(http.StatusOK, items)
	}
}
