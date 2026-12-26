package handlers

import (
	"net/http"
	"time"

	"github.com/DanovanGian/g-flow/api/models"
	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

type NotificationHandler struct {
	DB *gorm.DB
}

func (h *NotificationHandler) List(c *gin.Context) {
	items := []models.Notification{}
	if err := h.DB.Where("user_id = ?", c.GetUint("user_id")).Order("created_at desc").Limit(50).Find(&items).Error; err != nil {
		respondError(c, err)
		return
	}
	c.JSON(http.StatusOK, items)
}

func (h *NotificationHandler) Read(c *gin.Context) {
	res := h.DB.Model(&models.Notification{}).
		Where("id = ? AND user_id = ?", c.Param("id"), c.GetUint("user_id")).
		Update("read_at", time.Now())
	if res.Error != nil {
		respondError(c, res.Error)
		return
	}
	if res.RowsAffected == 0 {
		c.JSON(http.StatusNotFound, gin.H{"error": "notifikasi tidak ditemukan"})
		return
	}
	c.Status(http.StatusNoContent)
}
