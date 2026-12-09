# Speech to Text Dashboard

Real-time multilingual (Hindi + English) speech transcription with a history dashboard.

**Status:** in progress.

## Stack

Java 21, Spring Boot, PostgreSQL, React, Gemini Live API.

## Run locally

Needs Java 21, Node 22 or newer, and Docker.

```bash
cp .env.example .env              # then add your GEMINI_API_KEY
docker compose up -d              # PostgreSQL on port 5433
cd frontend
npm ci && npm run build           # builds the UI into the backend
cd ../backend
./mvnw spring-boot:run            # Windows: .\mvnw.cmd spring-boot:run
```

Open http://localhost:8085 (health check: `/actuator/health`).

For frontend work, run `npm run dev` in `frontend/` and open http://localhost:5173.

## Test

```bash
cd backend
./mvnw test                       # needs Docker (Testcontainers)
```
