package config

import (
	"log"
	"os"

	"github.com/DanovanGian/g-flow/api/models"
	"gorm.io/driver/postgres"
	"gorm.io/gorm"
)

func ConnectDB() *gorm.DB {
	db, err := gorm.Open(postgres.Open(os.Getenv("DATABASE_URL")), &gorm.Config{})
	if err != nil {
		log.Fatal("gagal konek database: ", err)
	}

	if err := db.AutoMigrate(
		&models.User{}, &models.Period{}, &models.Segment{},
		&models.Budget{}, &models.Income{}, &models.Expense{},
		&models.SavingsTx{}, &models.Wishlist{}, &models.Notification{},
		&models.Invoice{}, &models.UpcomingPayment{},
	); err != nil {
		log.Fatal("gagal migrasi: ", err)
	}
	return db
}
