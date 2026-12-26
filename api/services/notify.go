package services

import (
	"fmt"
	"strconv"
	"strings"

	"github.com/DanovanGian/g-flow/api/models"
	"gorm.io/gorm"
)

func rupiah(n int64) string {
	sign := ""
	if n < 0 {
		sign, n = "-", -n
	}
	s := strconv.FormatInt(n, 10)
	var parts []string
	for len(s) > 3 {
		parts = append([]string{s[len(s)-3:]}, parts...)
		s = s[:len(s)-3]
	}
	return sign + "Rp" + strings.Join(append([]string{s}, parts...), ".")
}

// NotifyClose dipanggil setelah transaksi tabungan periode ini tersimpan.
func NotifyClose(tx *gorm.DB, period models.Period, total int64) error {
	var balance int64
	if err := tx.Model(&models.SavingsTx{}).Where("user_id = ?", period.UserID).
		Select("COALESCE(SUM(amount), 0)").Scan(&balance).Error; err != nil {
		return err
	}

	items := []models.Notification{{
		UserID: period.UserID,
		Type:   "month_summary",
		Message: fmt.Sprintf("Ringkasan %d/%d: perubahan tabungan %s, saldo %s",
			period.Month, period.Year, rupiah(total), rupiah(balance)),
	}}

	var wishlists []models.Wishlist
	if err := tx.Where("user_id = ? AND status = ?", period.UserID, "active").
		Order("priority, id").Find(&wishlists).Error; err != nil {
		return err
	}

	before := balance - total
	var needed int64
	for _, w := range wishlists {
		needed += w.Price
		if needed > before && needed <= balance {
			items = append(items, models.Notification{
				UserID:  period.UserID,
				Type:    "wishlist_reached",
				Message: fmt.Sprintf("Tabunganmu sudah cukup untuk %s", w.Name),
			})
		}
	}
	return tx.Create(&items).Error
}
