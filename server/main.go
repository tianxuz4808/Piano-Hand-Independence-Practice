// Command twohands serves the Two Hands piano trainer.
//
// The React app is built into ./dist (see ../web) and embedded in the binary, so the
// server is a single file with no runtime dependencies. All practice data stays in the
// browser (localStorage and IndexedDB), as it always has; the server only serves the app.
package main

import (
	"context"
	"embed"
	"errors"
	"flag"
	"io/fs"
	"log"
	"net/http"
	"os"
	"os/signal"
	"strings"
	"syscall"
	"time"
)

//go:embed all:dist
var dist embed.FS

func main() {
	addr := flag.String("addr", defaultAddr(), "address to listen on")
	flag.Parse()

	files, err := fs.Sub(dist, "dist")
	if err != nil {
		log.Fatal(err)
	}
	if _, err := fs.Stat(files, "index.html"); err != nil {
		log.Fatal("the app is not built: run `npm run build` in web/ first")
	}

	srv := &http.Server{
		Addr:              *addr,
		Handler:           newHandler(files),
		ReadHeaderTimeout: 10 * time.Second,
	}

	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()
	go func() {
		<-ctx.Done()
		shutdown, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()
		srv.Shutdown(shutdown)
	}()

	log.Printf("Two Hands is running at http://localhost%s", displayAddr(*addr))
	if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
		log.Fatal(err)
	}
}

// defaultAddr listens on $PORT when it is set, and on port 8000 otherwise.
func defaultAddr() string {
	if p := os.Getenv("PORT"); p != "" {
		return ":" + p
	}
	return ":8000"
}

func displayAddr(addr string) string {
	if i := strings.LastIndex(addr, ":"); i >= 0 {
		return addr[i:]
	}
	return addr
}

// newHandler serves the built app from files.
func newHandler(files fs.FS) http.Handler {
	static := http.FileServerFS(files)
	mux := http.NewServeMux()
	mux.HandleFunc("GET /healthz", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "text/plain; charset=utf-8")
		w.Write([]byte("ok\n"))
	})
	mux.HandleFunc("GET /", func(w http.ResponseWriter, r *http.Request) {
		h := w.Header()
		h.Set("X-Content-Type-Options", "nosniff")
		h.Set("Referrer-Policy", "no-referrer")
		if strings.HasPrefix(r.URL.Path, "/assets/") {
			// Vite puts a content hash in every asset name, so they never change.
			h.Set("Cache-Control", "public, max-age=31536000, immutable")
		} else {
			h.Set("Cache-Control", "no-cache")
		}
		static.ServeHTTP(w, r)
	})
	return mux
}
