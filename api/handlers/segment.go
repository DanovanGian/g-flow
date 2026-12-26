package handlers

import (
	"net/http"

	"github.com/DanovanGian/g-flow/api/models"
	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

type SegmentHandler struct {
	DB *gorm.DB
}

type segmentInput struct {
	Name     string `json:"name" binding:"required,max=50"`
	IsActive *bool  `json:"is_active"`
}

func (h *SegmentHandler) List(c *gin.Context) {
	segments := []models.Segment{}
	if err := h.DB.Where("user_id = ?", c.GetUint("user_id")).Order("name").Find(&segments).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "gagal mengambil segmen"})
		return
	}
	c.JSON(http.StatusOK, segments)
}

func (h *SegmentHandler) Create(c *gin.Context) {
	var in segmentInput
	if err := c.ShouldBindJSON(&in); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	segment := models.Segment{UserID: c.GetUint("user_id"), Name: in.Name, IsActive: true}
	if err := h.DB.Create(&segment).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "gagal membuat segmen"})
		return
	}
	c.JSON(http.StatusCreated, segment)
}

func (h *SegmentHandler) find(c *gin.Context) (models.Segment, bool) {
	var segment models.Segment
	err := h.DB.Where("id = ? AND user_id = ?", c.Param("id"), c.GetUint("user_id")).First(&segment).Error
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "segmen tidak ditemukan"})
		return segment, false
	}
	return segment, true
}

func (h *SegmentHandler) Update(c *gin.Context) {
	segment, ok := h.find(c)
	if !ok {
		return
	}

	var in segmentInput
	if err := c.ShouldBindJSON(&in); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	segment.Name = in.Name
	if in.IsActive != nil {
		segment.IsActive = *in.IsActive
	}
	if err := h.DB.Save(&segment).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "gagal mengubah segmen"})
		return
	}
	c.JSON(http.StatusOK, segment)
}

// Delete hanya menonaktifkan, supaya riwayat anggaran tetap utuh.
func (h *SegmentHandler) Delete(c *gin.Context) {
	segment, ok := h.find(c)
	if !ok {
		return
	}
	if err := h.DB.Model(&segment).Update("is_active", false).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "gagal menghapus segmen"})
		return
	}
	c.Status(http.StatusNoContent)
}
