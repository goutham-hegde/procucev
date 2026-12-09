# Speech to Text Dashboard

Speak in Hindi, English or a mix of both and watch the words appear as you talk. Save the transcript, then search, edit and delete it from a history dashboard.

**Live demo:** https://procucev-tgm0.onrender.com (the free server sleeps when idle, so the first load can take a few minutes)

## Features

- Real-time transcription with provisional text while you speak
- Automatic language detection, including code-switching
- History dashboard: create, read, update, delete, search and paging
- PostgreSQL storage with versioned schema migrations

## Stack

Java 21 · Spring Boot 4 · Spring WebSocket · Spring Data JPA · Flyway · PostgreSQL · React · TypeScript · Gemini Live API

## How it works

```
Browser mic ──16 kHz PCM──▶ Spring Boot ──────▶ Gemini Live API
            ◀──text────────  /ws/transcribe ◀──
Browser     ──REST────────▶  /api/transcriptions ──▶ PostgreSQL
```

- An `AudioWorklet` downsamples the microphone to 16-bit mono PCM and sends it every 100 ms.
- The server relays audio to Gemini, so **the API key never reaches the browser**.
- Gemini returns interim text (replaced as you speak) and final text (kept).

### About the model

This uses `gemini-3.5-transcribe-live`, the Live API model Google documents for transcription. The assignment mentions Gemini 3.8 Live, which Google documents as a conversational voice agent. The model name can be changed with `GEMINI_MODEL`.

### Known limitation

Language is detected per sentence. Switching between Hindi and English from one sentence to the next works, but switching in the middle of a sentence does not: the whole sentence is written in the script Gemini chose at its start. Hindi words are sometimes written in Roman letters. The transcript is editable before saving.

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

The tests cover the REST API against a real PostgreSQL, and the live relay against a stand-in for Gemini, so no API key is needed.

## API

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/transcriptions?q=&page=0&size=10` | List and search, newest first |
| GET | `/api/transcriptions/{id}` | Read one |
| POST | `/api/transcriptions` | Create (`content`, optional `title`, `durationSeconds`) |
| PATCH | `/api/transcriptions/{id}` | Update `title` and/or `content` |
| DELETE | `/api/transcriptions/{id}` | Delete |
| WebSocket | `/ws/transcribe` | Send PCM audio, receive transcript events |

## Deploy (Render + Neon)

1. Create a free PostgreSQL database on [Neon](https://neon.tech).
2. On [Render](https://render.com), choose **New → Blueprint** and select this repository.
3. Enter the environment variables:

| Variable | Value |
|---|---|
| `GEMINI_API_KEY` | key from https://aistudio.google.com/apikey |
| `DATABASE_URL` | `jdbc:postgresql://<neon-host>/<database>?sslmode=require` |
| `DATABASE_USERNAME` | Neon role name |
| `DATABASE_PASSWORD` | Neon password |

Neon shows a `postgresql://user:password@host/db` string. Split it into the three variables above; the URL must start with `jdbc:` and must not contain the user or password.

## Known limitations

- No login: every visitor sees the same history.
- Google's free tier may use submitted audio to improve its products.
- A recording stops after 9.5 minutes (the model allows 10 per session).
- At most 3 people can record at once, to protect the API quota.
