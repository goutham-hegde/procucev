# Speech to Text Dashboard

Real-time multilingual (Hindi + English) speech transcription with a history dashboard.

**Status:** in progress.

## Stack

Java 21, Spring Boot, PostgreSQL, React, Gemini Live API.

## Run locally

Needs Java 21 and Docker.

```bash
cp .env.example .env              # then add your GEMINI_API_KEY
docker compose up -d              # PostgreSQL on port 5433
cd backend
./mvnw spring-boot:run            # Windows: .\mvnw.cmd spring-boot:run
```

Health check: http://localhost:8085/actuator/health

## Test

```bash
cd backend
./mvnw test                       # needs Docker (Testcontainers)
```
