# Two Hands: React frontend (web/) served by a Go server (server/).

.PHONY: run build web server test dev

# Run the app at http://localhost:8000 (uses the committed build in server/dist).
run:
	cd server && go run .

# Rebuild the frontend into server/dist, then build the server binary.
build: web server

web:
	cd web && npm ci && npm run build

server:
	cd server && go build -o twohands .

test:
	cd server && go vet ./... && go test ./...

# Frontend dev server with hot reload at http://localhost:5173
dev:
	cd web && npm run dev
