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
	segment := &handlers.SegmentHandler{DB: db}
	period := &handlers.PeriodHandler{DB: db}
	income := &handlers.IncomeHandler{DB: db}
	budget := &handlers.BudgetHandler{DB: db}
	expense := &handlers.ExpenseHandler{DB: db}
	notification := &handlers.NotificationHandler{DB: db}
	savings := &handlers.SavingsHandler{DB: db}
	wishlist := &handlers.WishlistHandler{DB: db}
	invoice := &handlers.InvoiceHandler{DB: db}
	upcomingPayment := &handlers.UpcomingPaymentHandler{DB: db}

	r.GET("/health", func(c *gin.Context) {
		c.JSON(http.StatusOK, gin.H{"status": "ok"})
	})

	api := r.Group("/api")
	api.POST("/register", auth.Register)
	api.POST("/login", auth.Login)

	private := api.Group("", middleware.Auth())
	private.GET("/me", auth.Me)

	private.GET("/segments", segment.List)
	private.POST("/segments", segment.Create)
	private.PUT("/segments/:id", segment.Update)
	private.DELETE("/segments/:id", segment.Delete)

	private.GET("/periods", period.List)
	private.POST("/periods", period.Create)
	private.GET("/periods/:id", period.Detail)
	private.POST("/periods/:id/incomes", income.Create)
	private.PUT("/periods/:id/budgets", budget.Set)
	private.POST("/periods/:id/close", savings.Close)

	private.GET("/budgets/:id/expenses", expense.List)
	private.POST("/budgets/:id/expenses", expense.Create)
	private.GET("/expenses/:id/proof", expense.Proof)
	private.PUT("/expenses/:id", expense.Update)
	private.DELETE("/expenses/:id", expense.Delete)
	private.PUT("/incomes/:id", income.Update)
	private.DELETE("/incomes/:id", income.Delete)

	private.GET("/notifications", notification.List)
	private.PUT("/notifications/:id/read", notification.Read)

	private.GET("/savings", savings.Get)
	private.GET("/transactions", handlers.Transactions(db))

	private.GET("/invoices", invoice.List)
	private.POST("/invoices", invoice.Create)
	private.PUT("/invoices/:id", invoice.Update)
	private.PUT("/invoices/:id/status", invoice.SetStatus)
	private.DELETE("/invoices/:id", invoice.Delete)

	private.GET("/upcoming-payments", upcomingPayment.List)
	private.POST("/upcoming-payments", upcomingPayment.Create)
	private.PUT("/upcoming-payments/:id", upcomingPayment.Update)
	private.POST("/upcoming-payments/:id/complete", upcomingPayment.Complete)
	private.DELETE("/upcoming-payments/:id", upcomingPayment.Delete)

	private.GET("/wishlists", wishlist.List)
	private.POST("/wishlists", wishlist.Create)
	private.PUT("/wishlists/:id", wishlist.Update)
	private.DELETE("/wishlists/:id", wishlist.Delete)
	private.POST("/wishlists/:id/buy", wishlist.Buy)
}
