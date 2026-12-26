package main

import (
	"log"
	"os"

	"github.com/DanovanGian/g-flow/api/config"
	"github.com/DanovanGian/g-flow/api/routes"
	"github.com/gin-gonic/gin"
	"github.com/joho/godotenv"
)

func main() {
	if err := godotenv.Load(); err != nil {
		log.Println(".env tidak ditemukan")
	}
	if os.Getenv("JWT_SECRET") == "" {
		log.Fatal("JWT_SECRET belum diisi")
	}
	db := config.ConnectDB()

	r := gin.Default()
	routes.Setup(r, db)

	if err := r.Run(":" + os.Getenv("PORT")); err != nil {
		log.Fatal(err)
	}
}