package main

import (
	"io"
	"io/fs"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"testing/fstest"
)

func get(t *testing.T, h http.Handler, path string) *http.Response {
	t.Helper()
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, path, nil))
	return rec.Result()
}

func body(t *testing.T, r *http.Response) string {
	t.Helper()
	b, err := io.ReadAll(r.Body)
	if err != nil {
		t.Fatal(err)
	}
	return string(b)
}

func TestServesApp(t *testing.T) {
	files := fstest.MapFS{
		"index.html":       {Data: []byte(`<div id="root"></div>`)},
		"assets/app-1a.js": {Data: []byte(`console.log(1)`)},
	}
	h := newHandler(files)

	r := get(t, h, "/")
	if r.StatusCode != http.StatusOK || !strings.Contains(body(t, r), `id="root"`) {
		t.Fatalf("GET / = %d, want the app page", r.StatusCode)
	}
	if got := r.Header.Get("Cache-Control"); got != "no-cache" {
		t.Errorf("GET / Cache-Control = %q, want no-cache", got)
	}

	r = get(t, h, "/assets/app-1a.js")
	if r.StatusCode != http.StatusOK {
		t.Fatalf("GET asset = %d", r.StatusCode)
	}
	if got := r.Header.Get("Cache-Control"); !strings.Contains(got, "immutable") {
		t.Errorf("asset Cache-Control = %q, want immutable", got)
	}
	if got := r.Header.Get("Content-Type"); !strings.HasPrefix(got, "text/javascript") {
		t.Errorf("asset Content-Type = %q", got)
	}

	if r := get(t, h, "/missing.js"); r.StatusCode != http.StatusNotFound {
		t.Errorf("GET /missing.js = %d, want 404", r.StatusCode)
	}
	if r := get(t, h, "/healthz"); r.StatusCode != http.StatusOK || body(t, r) != "ok\n" {
		t.Errorf("GET /healthz = %d", r.StatusCode)
	}
}

// The committed build must be embedded, so a fresh clone runs with `go run .` alone.
func TestEmbeddedBuild(t *testing.T) {
	files, err := fs.Sub(dist, "dist")
	if err != nil {
		t.Fatal(err)
	}
	b, err := fs.ReadFile(files, "index.html")
	if err != nil {
		t.Fatalf("dist/index.html is not embedded: %v", err)
	}
	r := get(t, newHandler(files), "/")
	if got := body(t, r); got != string(b) || !strings.Contains(got, "Two Hands") {
		t.Fatalf("GET / did not serve the embedded app")
	}
}
