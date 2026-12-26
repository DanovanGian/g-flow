package routes

import (
	"net/http"

	"github.com/DanovanGian/g-flow/api/handlers"
	"github.com/DanovanGian/g-flow/api/middleware"
	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

func Setup(r *gin.Engine, db *gorm.DB) {
	auth := &handlers.AuthHandler{DB: db}

	r.GET("/health", func(c *gin.Context) {
		c.JSON(http.StatusOK, gin.H{"status": "ok"})
	})

	api := r.Group("/api")
	api.POST("/register", auth.Register)
	api.POST("/login", auth.Login)

	private := api.Group("", middleware.Auth())
	private.GET("/me", auth.Me)
}