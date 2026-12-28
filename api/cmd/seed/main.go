package main

import (
	"bytes"
	"errors"
	"fmt"
	"log"
	"net/mail"
	"os"
	"path/filepath"
	"strings"
	"time"

	"github.com/DanovanGian/g-flow/api/config"
	"github.com/DanovanGian/g-flow/api/models"
	"github.com/joho/godotenv"
	"golang.org/x/crypto/bcrypt"
	"gorm.io/gorm"
)

var (
	errAlreadySeeded = errors.New("data demo sudah pernah dibuat")
	errHasData       = errors.New("akun tidak kosong; gunakan akun demo baru")
)

func main() {
	if err := godotenv.Load(); err != nil && os.Getenv("DATABASE_URL") == "" {
		log.Fatal("isi api/.env atau environment DATABASE_URL terlebih dahulu")
	}

	email := strings.ToLower(strings.TrimSpace(os.Getenv("SEED_EMAIL")))
	if email == "" {
		log.Fatal("SEED_EMAIL wajib diisi dengan email akun demo")
	}
	if address, err := mail.ParseAddress(email); err != nil || address.Address != email {
		log.Fatal("SEED_EMAIL harus berupa alamat email yang valid")
	}

	db := config.ConnectDB()
	var user models.User
	err := db.Where("email = ?", email).First(&user).Error
	switch {
	case err == nil:
		log.Printf("menggunakan akun yang sudah ada: %s (password tidak diubah)", email)
	case errors.Is(err, gorm.ErrRecordNotFound):
		password := os.Getenv("SEED_PASSWORD")
		if len(password) < 8 || len(password) > 72 {
			log.Fatal("SEED_PASSWORD wajib berisi 8–72 byte untuk membuat akun demo baru")
		}
		hash, err := bcrypt.GenerateFromPassword([]byte(password), bcrypt.DefaultCost)
		if err != nil {
			log.Fatal("gagal membuat password demo: ", err)
		}
		user = models.User{Name: "Demo G-Flow", Email: email, PasswordHash: string(hash)}
		if err := db.Create(&user).Error; err != nil {
			log.Fatal("gagal membuat akun demo: ", err)
		}
	default:
		log.Fatal("gagal mencari akun demo: ", err)
	}

	err = seedDemoData(db, user.ID, time.Now())
	switch {
	case errors.Is(err, errAlreadySeeded):
		log.Printf("data demo sudah tersedia untuk %s; transaksi Cash Flow minggu ini sudah dipastikan ada", email)
	case errors.Is(err, errHasData):
		log.Fatal(err, "; gunakan akun khusus untuk demo agar data pribadi tidak tercampur")
	case err != nil:
		log.Fatal("gagal membuat data demo: ", err)
	default:
		log.Printf("data demo berhasil dibuat. Masuk ke aplikasi dengan %s", email)
	}
}

func seedDemoData(db *gorm.DB, userID uint, now time.Time) error {
	proofName := ""
	proofCreated := false
	var proofErr error
	alreadySeeded := false
	err := db.Transaction(func(tx *gorm.DB) error {
		var seeded int64
		if err := tx.Model(&models.Segment{}).
			Where("user_id = ? AND name LIKE ?", userID, "Demo - %").
			Count(&seeded).Error; err != nil {
			return err
		}
		if seeded > 0 {
			if err := ensureCurrentWeekTransactions(tx, userID, now); err != nil {
				return err
			}
			alreadySeeded = true
			return nil
		}

		tables := []any{
			&models.Period{}, &models.Segment{}, &models.SavingsTx{},
			&models.Wishlist{}, &models.Notification{}, &models.Invoice{},
			&models.UpcomingPayment{},
		}
		for _, table := range tables {
			var count int64
			if err := tx.Model(table).Where("user_id = ?", userID).Count(&count).Error; err != nil {
				return err
			}
			if count > 0 {
				return errHasData
			}
		}

		segments := []models.Segment{
			{UserID: userID, Name: "Demo - Hunian", IsActive: true},
			{UserID: userID, Name: "Demo - Makanan", IsActive: true},
			{UserID: userID, Name: "Demo - Transportasi", IsActive: true},
		}
		if err := tx.Create(&segments).Error; err != nil {
			return err
		}

		currentMonth := time.Date(now.Year(), now.Month(), 1, 12, 0, 0, 0, now.Location())
		previousMonth := currentMonth.AddDate(0, -1, 0)
		currentPeriod := models.Period{UserID: userID, Month: int(currentMonth.Month()), Year: currentMonth.Year(), Status: "open"}
		previousPeriod := models.Period{UserID: userID, Month: int(previousMonth.Month()), Year: previousMonth.Year(), Status: "closed"}
		if err := tx.Create(&previousPeriod).Error; err != nil {
			return err
		}
		if err := tx.Create(&currentPeriod).Error; err != nil {
			return err
		}

		previousBudgets := []models.Budget{
			{PeriodID: previousPeriod.ID, SegmentID: segments[0].ID, Allocated: 5_000_000},
			{PeriodID: previousPeriod.ID, SegmentID: segments[1].ID, Allocated: 3_000_000},
			{PeriodID: previousPeriod.ID, SegmentID: segments[2].ID, Allocated: 1_500_000},
		}
		currentBudgets := []models.Budget{
			{PeriodID: currentPeriod.ID, SegmentID: segments[0].ID, Allocated: 5_500_000},
			{PeriodID: currentPeriod.ID, SegmentID: segments[1].ID, Allocated: 4_000_000},
			{PeriodID: currentPeriod.ID, SegmentID: segments[2].ID, Allocated: 2_000_000},
		}
		if err := tx.Create(&previousBudgets).Error; err != nil {
			return err
		}
		if err := tx.Create(&currentBudgets).Error; err != nil {
			return err
		}

		if err := tx.Create(&[]models.Income{
			{PeriodID: previousPeriod.ID, Amount: 10_000_000, Note: "Gaji bulanan", ReceivedAt: inMonth(previousMonth, 1)},
			{PeriodID: previousPeriod.ID, Amount: 2_000_000, Note: "Proyek lepas", ReceivedAt: inMonth(previousMonth, 15)},
			{PeriodID: currentPeriod.ID, Amount: 12_000_000, Note: "Gaji bulanan", ReceivedAt: inMonth(currentMonth, 1)},
			{PeriodID: currentPeriod.ID, Amount: 1_500_000, Note: "Proyek lepas", ReceivedAt: inMonth(currentMonth, max(1, now.Day()-5))},
		}).Error; err != nil {
			return err
		}

		previousExpenses := []models.Expense{
			demoExpense(previousBudgets[0].ID, 4_500_000, "Sewa rumah", inMonth(previousMonth, 3)),
			demoExpense(previousBudgets[1].ID, 1_200_000, "Belanja bulanan", inMonth(previousMonth, 8)),
			demoExpense(previousBudgets[1].ID, 1_000_000, "Makan dan minum", inMonth(previousMonth, 19)),
			demoExpense(previousBudgets[2].ID, 1_100_000, "Bensin dan transportasi", inMonth(previousMonth, 12)),
		}
		if err := tx.Create(&previousExpenses).Error; err != nil {
			return err
		}
		currentExpenses := []models.Expense{
			demoExpense(currentBudgets[0].ID, 4_800_000, "Sewa rumah", inMonth(currentMonth, 2)),
			demoExpense(currentBudgets[0].ID, 250_000, "Listrik dan air", inMonth(currentMonth, max(1, now.Day()-7))),
			demoExpense(currentBudgets[1].ID, 1_250_000, "Belanja mingguan", inMonth(currentMonth, max(1, now.Day()-5))),
			demoExpense(currentBudgets[1].ID, 1_100_000, "Makan dan minum", inMonth(currentMonth, max(1, now.Day()-2))),
			demoExpense(currentBudgets[2].ID, 1_650_000, "Bensin dan transportasi", inMonth(currentMonth, max(1, now.Day()-1))),
		}
		proofName, proofCreated, proofErr = writeDemoProof()
		if proofErr != nil {
			return proofErr
		}
		currentExpenses[0].ProofURL = &proofName
		currentExpenses[0].NoProofReason = nil
		if err := tx.Create(&currentExpenses).Error; err != nil {
			return err
		}

		savedAt := inMonth(previousMonth, 28)
		previousPeriodID := previousPeriod.ID
		previousSavings := []models.SavingsTx{
			{UserID: userID, PeriodID: &previousPeriodID, BudgetID: &previousBudgets[0].ID, Type: "sweep", Amount: 500_000, CreatedAt: savedAt},
			{UserID: userID, PeriodID: &previousPeriodID, BudgetID: &previousBudgets[1].ID, Type: "sweep", Amount: 800_000, CreatedAt: savedAt},
			{UserID: userID, PeriodID: &previousPeriodID, BudgetID: &previousBudgets[2].ID, Type: "sweep", Amount: 400_000, CreatedAt: savedAt},
			{UserID: userID, PeriodID: &previousPeriodID, Type: "unallocated", Amount: 2_500_000, CreatedAt: savedAt},
		}
		if err := tx.Create(&previousSavings).Error; err != nil {
			return err
		}

		if err := tx.Create(&[]models.Wishlist{
			{UserID: userID, Name: "Kursi kerja", Price: 1_800_000, Priority: 1, Status: "active"},
			{UserID: userID, Name: "Headphone", Price: 3_500_000, Priority: 2, Status: "active"},
			{UserID: userID, Name: "Liburan", Price: 8_000_000, Priority: 3, Status: "active"},
			{UserID: userID, Name: "Monitor", Price: 1_000_000, Priority: 4, Status: "bought"},
		}).Error; err != nil {
			return err
		}
		currentPeriodID := currentPeriod.ID
		if err := tx.Create(&models.SavingsTx{
			UserID: userID, PeriodID: &currentPeriodID, Type: "purchase",
			Amount: -1_000_000, CreatedAt: inMonth(currentMonth, max(1, now.Day()-2)),
		}).Error; err != nil {
			return err
		}

		paidAt := inMonth(currentMonth, max(1, now.Day()-1))
		paidIncome := models.Income{
			PeriodID: currentPeriod.ID, Amount: 1_200_000,
			Note: "Invoice INV-DEMO-003", ReceivedAt: paidAt,
		}
		if err := tx.Create(&paidIncome).Error; err != nil {
			return err
		}
		paidExpense := demoExpense(currentBudgets[0].ID, 600_000, "Vendor Demo", paidAt)
		paidExpense.Note = "Invoice INV-DEMO-004"
		if err := tx.Create(&paidExpense).Error; err != nil {
			return err
		}
		reason := "Data demonstrasi dari pembayaran terjadwal"
		scheduledExpense := models.Expense{
			BudgetID: currentBudgets[1].ID, Amount: 350_000, Note: "Tagihan telepon",
			SpentAt: inMonth(currentMonth, max(1, now.Day()-3)), NoProofReason: &reason,
		}
		if err := tx.Create(&scheduledExpense).Error; err != nil {
			return err
		}

		payable := "payable"
		receivable := "receivable"
		incomeType := "income"
		expenseType := "expense"
		invoiceRows := []models.Invoice{
			{UserID: userID, Number: "INV-DEMO-001", Party: "Penyedia internet", Type: payable, Amount: 450_000, DueDate: now.AddDate(0, 0, -4), Status: "open", Note: "Tagihan bulanan"},
			{UserID: userID, Number: "INV-DEMO-002", Party: "Klien proyek", Type: receivable, Amount: 2_500_000, DueDate: now.AddDate(0, 0, 5), Status: "open", Note: "Termin pekerjaan"},
			{UserID: userID, Number: "INV-DEMO-003", Party: "Klien desain", Type: receivable, Amount: paidIncome.Amount, DueDate: paidAt, Status: "paid", Note: "Proyek selesai", PaidAt: &paidAt, PaymentRecordType: &incomeType, PaymentRecordID: &paidIncome.ID},
			{UserID: userID, Number: "INV-DEMO-004", Party: "Vendor Demo", Type: payable, Amount: paidExpense.Amount, DueDate: paidAt, Status: "paid", Note: "Peralatan kerja", PaidAt: &paidAt, PaymentRecordType: &expenseType, PaymentRecordID: &paidExpense.ID},
		}
		if err := tx.Create(&invoiceRows).Error; err != nil {
			return err
		}

		lastPaidAt := inMonth(currentMonth, max(1, now.Day()-3))
		savingsExpenseID := scheduledExpense.ID
		nextDue := now.AddDate(0, 0, 3)
		upcomingRows := []models.UpcomingPayment{
			{UserID: userID, Title: "Tagihan internet", Amount: 450_000, DueDate: nextDue, DayOfMonth: nextDue.Day(), Frequency: "monthly", Status: "pending", Note: "Bayar sebelum jatuh tempo"},
			{UserID: userID, Title: "Iuran lingkungan", Amount: 150_000, DueDate: now.AddDate(0, 0, -2), DayOfMonth: now.AddDate(0, 0, -2).Day(), Frequency: "once", Status: "pending"},
			{UserID: userID, Title: "Tagihan telepon", Amount: scheduledExpense.Amount, DueDate: lastPaidAt, DayOfMonth: lastPaidAt.Day(), Frequency: "once", Status: "completed", LastPaidAt: &lastPaidAt, LastExpenseID: &savingsExpenseID},
		}
		if err := tx.Create(&upcomingRows).Error; err != nil {
			return err
		}

		if err := tx.Create(&[]models.Notification{
			{UserID: userID, BudgetID: &currentBudgets[1].ID, Type: "budget_50", Message: "Pengeluaran Demo - Makanan sudah melewati 50% dari jatah"},
			{UserID: userID, BudgetID: &currentBudgets[2].ID, Type: "budget_80", Message: "Pengeluaran Demo - Transportasi sudah melewati 80% dari jatah"},
			{UserID: userID, BudgetID: &currentBudgets[0].ID, Type: "budget_100", Message: "Pengeluaran Demo - Hunian sudah melewati 100% dari jatah"},
			{UserID: userID, Type: "month_summary", Message: "Data demo: bulan lalu berhasil menambah tabungan"},
		}).Error; err != nil {
			return err
		}
		return ensureCurrentWeekTransactions(tx, userID, now)
	})
	if err != nil && proofCreated {
		if cleanupErr := os.Remove(filepath.Join("uploads", proofName)); cleanupErr != nil && !errors.Is(cleanupErr, os.ErrNotExist) {
			return errors.Join(err, fmt.Errorf("gagal menghapus bukti demo sementara: %w", cleanupErr))
		}
	}
	if err == nil && alreadySeeded {
		return errAlreadySeeded
	}
	return err
}

func ensureCurrentWeekTransactions(tx *gorm.DB, userID uint, now time.Time) error {
	var segments []models.Segment
	if err := tx.Where("user_id = ? AND name LIKE ?", userID, "Demo - %").Find(&segments).Error; err != nil {
		return fmt.Errorf("gagal mencari segmen demo: %w", err)
	}

	var foodSegment *models.Segment
	for i := range segments {
		if segments[i].Name == "Demo - Makanan" {
			foodSegment = &segments[i]
		}
	}
	if foodSegment == nil {
		return errors.New("segmen Demo - Makanan tidak ditemukan pada akun demo")
	}

	currentMonth := time.Date(now.Year(), now.Month(), 1, 12, 0, 0, 0, now.Location())
	var period models.Period
	err := tx.Where("user_id = ? AND month = ? AND year = ?", userID, int(currentMonth.Month()), currentMonth.Year()).
		First(&period).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		period = models.Period{UserID: userID, Month: int(currentMonth.Month()), Year: currentMonth.Year(), Status: "open"}
		if err := tx.Create(&period).Error; err != nil {
			return fmt.Errorf("gagal membuat periode demo bulan ini: %w", err)
		}
	} else if err != nil {
		return fmt.Errorf("gagal mencari periode demo bulan ini: %w", err)
	}

	var foodBudget models.Budget
	for _, segment := range segments {
		var budget models.Budget
		err := tx.Where("period_id = ? AND segment_id = ?", period.ID, segment.ID).First(&budget).Error
		if errors.Is(err, gorm.ErrRecordNotFound) {
			budget = models.Budget{
				PeriodID: period.ID, SegmentID: segment.ID,
				Allocated: demoBudgetAllocation(segment.Name),
			}
			if err := tx.Create(&budget).Error; err != nil {
				return fmt.Errorf("gagal menyiapkan anggaran demo: %w", err)
			}
		} else if err != nil {
			return fmt.Errorf("gagal mencari anggaran demo: %w", err)
		}
		if segment.ID == foodSegment.ID {
			foodBudget = budget
		}
	}

	weekStart := demoWeekStart(now)
	sampleDate := demoSampleDate(now)
	weekKey := weekStart.Format("2006-01-02")
	incomeNote := fmt.Sprintf("Demo Cash Flow %s - Pemasukan", weekKey)
	expenseNote := fmt.Sprintf("Demo Cash Flow %s - Pengeluaran", weekKey)

	var count int64
	if err := tx.Model(&models.Income{}).
		Where("period_id = ? AND note = ?", period.ID, incomeNote).
		Count(&count).Error; err != nil {
		return fmt.Errorf("gagal memeriksa transaksi demo: %w", err)
	}
	if count == 0 {
		income := models.Income{PeriodID: period.ID, Amount: 2_000_000, Note: incomeNote, ReceivedAt: sampleDate}
		if err := tx.Create(&income).Error; err != nil {
			return fmt.Errorf("gagal membuat pemasukan demo minggu ini: %w", err)
		}
	}

	count = 0
	if err := tx.Model(&models.Expense{}).
		Where("budget_id = ? AND note = ?", foodBudget.ID, expenseNote).
		Count(&count).Error; err != nil {
		return fmt.Errorf("gagal memeriksa transaksi demo: %w", err)
	}
	if count == 0 {
		reason := "Data demo minggu berjalan"
		expense := models.Expense{
			BudgetID: foodBudget.ID, Amount: 350_000, Note: expenseNote,
			SpentAt: sampleDate, NoProofReason: &reason,
		}
		if err := tx.Create(&expense).Error; err != nil {
			return fmt.Errorf("gagal membuat pengeluaran demo minggu ini: %w", err)
		}
	}
	return nil
}

func demoBudgetAllocation(segmentName string) int64 {
	switch segmentName {
	case "Demo - Hunian":
		return 5_500_000
	case "Demo - Makanan":
		return 4_000_000
	case "Demo - Transportasi":
		return 2_000_000
	default:
		return 1_000_000
	}
}

func demoWeekStart(now time.Time) time.Time {
	day := time.Date(now.Year(), now.Month(), now.Day(), 0, 0, 0, 0, now.Location())
	daysSinceMonday := (int(day.Weekday()) + 6) % 7
	return day.AddDate(0, 0, -daysSinceMonday)
}

func demoSampleDate(now time.Time) time.Time {
	return time.Date(now.Year(), now.Month(), now.Day(), 12, 0, 0, 0, now.Location())
}

func writeDemoProof() (string, bool, error) {
	content := []byte("BT /F1 18 Tf 40 120 Td (Demo G-Flow receipt) Tj ET")
	objects := []string{
		"<< /Type /Catalog /Pages 2 0 R >>",
		"<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
		"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 200] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
		"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
		fmt.Sprintf("<< /Length %d >>\nstream\n%s\nendstream", len(content), content),
	}
	var pdf bytes.Buffer
	pdf.WriteString("%PDF-1.4\n")
	offsets := []int{0}
	for i, object := range objects {
		offsets = append(offsets, pdf.Len())
		fmt.Fprintf(&pdf, "%d 0 obj\n%s\nendobj\n", i+1, object)
	}
	xrefOffset := pdf.Len()
	fmt.Fprintf(&pdf, "xref\n0 %d\n0000000000 65535 f \n", len(objects)+1)
	for _, offset := range offsets[1:] {
		fmt.Fprintf(&pdf, "%010d 00000 n \n", offset)
	}
	fmt.Fprintf(&pdf, "trailer\n<< /Size %d /Root 1 0 R >>\nstartxref\n%d\n%%%%EOF\n", len(objects)+1, xrefOffset)

	if err := os.MkdirAll("uploads", 0o755); err != nil {
		return "", false, fmt.Errorf("gagal membuat folder upload demo: %w", err)
	}
	file, err := os.CreateTemp("uploads", "gflow-demo-*.pdf")
	if err != nil {
		return "", false, fmt.Errorf("gagal membuat bukti demo: %w", err)
	}
	name := filepath.Base(file.Name())
	if err := file.Chmod(0o644); err != nil {
		file.Close()
		os.Remove(file.Name())
		return "", false, fmt.Errorf("gagal mengatur akses bukti demo: %w", err)
	}
	if _, err := file.Write(pdf.Bytes()); err != nil {
		file.Close()
		os.Remove(file.Name())
		return "", false, fmt.Errorf("gagal menulis bukti demo: %w", err)
	}
	if err := file.Close(); err != nil {
		os.Remove(file.Name())
		return "", false, fmt.Errorf("gagal menutup bukti demo: %w", err)
	}
	return name, true, nil
}

func demoExpense(budgetID uint, amount int64, note string, spentAt time.Time) models.Expense {
	reason := "Data demonstrasi"
	return models.Expense{
		BudgetID: budgetID, Amount: amount, Note: note,
		SpentAt: spentAt, NoProofReason: &reason,
	}
}

func inMonth(month time.Time, day int) time.Time {
	return time.Date(month.Year(), month.Month(), min(day, monthDays(month)), 12, 0, 0, 0, month.Location())
}

func monthDays(month time.Time) int {
	return time.Date(month.Year(), month.Month()+1, 0, 0, 0, 0, 0, month.Location()).Day()
}
