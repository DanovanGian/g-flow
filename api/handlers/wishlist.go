package handlers

import (
	"net/http"

	"github.com/DanovanGian/g-flow/api/models"
	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

type WishlistHandler struct {
	DB *gorm.DB
}

type wishlistInput struct {
	Name     string `json:"name" binding:"required,max=100"`
	Price    int64  `json:"price" binding:"required,gt=0"`
	Priority int    `json:"priority" binding:"required,min=1"`
}

type wishlistItem struct {
	models.Wishlist
	Collected int64 `json:"collected"`
	Shortage  int64 `json:"shortage"`
}

func savingsBalance(db *gorm.DB, userID uint) (int64, error) {
	var balance int64
	err := db.Model(&models.SavingsTx{}).Where("user_id = ?", userID).
		Select("COALESCE(SUM(amount), 0)").Scan(&balance).Error
	return balance, err
}

func (h *WishlistHandler) List(c *gin.Context) {
	userID := c.GetUint("user_id")

	balance, err := savingsBalance(h.DB, userID)
	if err != nil {
		respondError(c, err)
		return
	}

	var wishlists []models.Wishlist
	if err := h.DB.Where("user_id = ? AND status = ?", userID, "active").
		Order("priority, id").Find(&wishlists).Error; err != nil {
		respondError(c, err)
		return
	}

	left := max(balance, 0)
	items := []wishlistItem{}
	for _, w := range wishlists {
		collected := min(left, w.Price)
		left -= collected
		items = append(items, wishlistItem{Wishlist: w, Collected: collected, Shortage: w.Price - collected})
	}
	c.JSON(http.StatusOK, gin.H{"balance": balance, "items": items})
}

func (h *WishlistHandler) Create(c *gin.Context) {
	var in wishlistInput
	if err := c.ShouldBindJSON(&in); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	item := models.Wishlist{UserID: c.GetUint("user_id"), Name: in.Name, Price: in.Price, Priority: in.Priority}
	if err := h.DB.Create(&item).Error; err != nil {
		respondError(c, err)
		return
	}
	c.JSON(http.StatusCreated, item)
}

func findWishlist(db *gorm.DB, c *gin.Context) (models.Wishlist, error) {
	var item models.Wishlist
	err := db.Where("id = ? AND user_id = ? AND status = ?", c.Param("id"), c.GetUint("user_id"), "active").
		First(&item).Error
	if err != nil {
		return item, httpError{http.StatusNotFound, "wishlist tidak ditemukan"}
	}
	return item, nil
}

func (h *WishlistHandler) Update(c *gin.Context) {
	item, err := findWishlist(h.DB, c)
	if err != nil {
		respondError(c, err)
		return
	}

	var in wishlistInput
	if err := c.ShouldBindJSON(&in); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	item.Name, item.Price, item.Priority = in.Name, in.Price, in.Priority
	if err := h.DB.Save(&item).Error; err != nil {
		respondError(c, err)
		return
	}
	c.JSON(http.StatusOK, item)
}

func (h *WishlistHandler) Delete(c *gin.Context) {
	item, err := findWishlist(h.DB, c)
	if err != nil {
		respondError(c, err)
		return
	}
	if err := h.DB.Delete(&item).Error; err != nil {
		respondError(c, err)
		return
	}
	c.Status(http.StatusNoContent)
}

func (h *WishlistHandler) Buy(c *gin.Context) {
	err := h.DB.Transaction(func(tx *gorm.DB) error {
		userID := c.GetUint("user_id")

		// Kunci baris user supaya tabungan tidak terpakai dua kali.
		var user models.User
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).First(&user, userID).Error; err != nil {
			return err
		}

		item, err := findWishlist(tx, c)
		if err != nil {
			return err
		}
		balance, err := savingsBalance(tx, userID)
		if err != nil {
			return err
		}
		if balance < item.Price {
			return httpError{http.StatusBadRequest, "tabungan belum cukup"}
		}

		if err := tx.Create(&models.SavingsTx{UserID: userID, Type: "purchase", Amount: -item.Price}).Error; err != nil {
			return err
		}
		return tx.Model(&item).Update("status", "bought").Error
	})
	if err != nil {
		respondError(c, err)
		return
	}
	c.Status(http.StatusNoContent)
}
