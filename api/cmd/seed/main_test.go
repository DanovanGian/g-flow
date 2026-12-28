package main

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestWriteDemoProofCreatesPdf(t *testing.T) {
	workingDirectory, err := os.Getwd()
	if err != nil {
		t.Fatal(err)
	}
	if err := os.Chdir(t.TempDir()); err != nil {
		t.Fatal(err)
	}
	defer func() {
		if err := os.Chdir(workingDirectory); err != nil {
			t.Error(err)
		}
	}()

	name, created, err := writeDemoProof()
	if err != nil {
		t.Fatal(err)
	}
	if !created {
		t.Fatal("writeDemoProof did not report creating a file")
	}
	data, err := os.ReadFile(filepath.Join("uploads", name))
	if err != nil {
		t.Fatal(err)
	}
	if !strings.HasPrefix(string(data), "%PDF-1.4\n") || !strings.HasSuffix(string(data), "%%EOF\n") {
		t.Fatal("generated proof does not have a valid PDF header and footer")
	}
}
