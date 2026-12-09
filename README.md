# Speech to Text Dashboard

Speak in Hindi, English or a mix of both and watch the words appear as you talk. Save the transcript, then search, edit and delete it from your list of past recordings.

**Live demo: https://procucev-tgm0.onrender.com**
The free server sleeps when idle, so the first load can take a few minutes.

## What it does

- Real-time transcription: grey provisional text while you speak, black once it is final
- Hindi, English or mixed speech, with automatic language detection
- Review and fix the transcript before saving
- Past recordings: search, open, edit, delete, copy and download as text
- Saved in PostgreSQL

**Built with:** Java 21, Spring Boot 4, PostgreSQL, React + TypeScript, Gemini Live API

## How it works

```
Browser mic ──16 kHz PCM──▶ Spring Boot ──────▶ Gemini Live API
            ◀──text────────  /ws/transcribe ◀──
Browser     ──REST────────▶  /api/transcriptions ──▶ PostgreSQL
```

- The browser sends microphone audio to the server over a WebSocket.
- The server relays it to Gemini, so **the API key never reaches the browser**.
- Gemini returns interim text (replaced as you speak) and final text (kept).

The model is `gemini-3.5-transcribe-live`, the Live API model Google documents for transcription. The assignment mentions Gemini 3.8 Live, which Google documents as a conversational voice agent. Change the model with `GEMINI_MODEL`.

## Run locally

Needs Java 21, Node 22+ and Docker.

```bash
cp .env.example .env              # add your GEMINI_API_KEY
docker compose up -d              # PostgreSQL on port 5433
cd frontend && npm ci && npm run build
cd ../backend && ./mvnw spring-boot:run   # Windows: .\mvnw.cmd spring-boot:run
```

Open http://localhost:8085. For frontend work, run `npm run dev` in `frontend/` and open http://localhost:5173.

**Tests:** `cd backend && ./mvnw test` (needs Docker). They cover the REST API against a real PostgreSQL and the live relay against a stand-in for Gemini, so no API key is needed.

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

1. Create a free PostgreSQL database on [Neon](https://neon.tech). Choose the Singapore region and turn connection pooling off.
2. On [Render](https://render.com), choose **New → Blueprint** and select this repository.
3. Set these environment variables:

| Variable | Value |
|---|---|
| `GEMINI_API_KEY` | key from https://aistudio.google.com/apikey |
| `DATABASE_URL` | `jdbc:postgresql://<neon-host>/<database>?sslmode=require` |
| `DATABASE_USERNAME` | Neon role name |
| `DATABASE_PASSWORD` | Neon password |

Neon shows a `postgresql://user:password@host/db` string. Split it into the variables above. The URL must start with `jdbc:` and must not contain the user or password.

## Known limitations

- **Language is detected per sentence.** Switching between Hindi and English from one sentence to the next works. Switching in the middle of a sentence does not: the whole sentence is written in the script Gemini chose at its start. Hindi words are sometimes written in Roman letters. You can fix the text before saving.
- **No login.** Every visitor sees the same recordings.
- Google's free tier may use submitted audio to improve its products.
- A recording stops after 9.5 minutes, and at most 3 people can record at once, to protect the API quota.
- The free server starts slowly after it has been idle.

## With more time, I would

1. **Fix mixed-language sentences.** Try language hints for Gemini, and evaluate an open-source model I host myself (for example Whisper or an Indian-language model), since the assignment prefers open source.
2. **Add login,** so each person sees only their own recordings and can't delete someone else's.
3. **Keep the audio** and play it back next to the transcript, so mistakes are easy to check.
4. **Test the frontend automatically** and run all tests on every pull request.
5. **Recover from dropped connections** instead of ending the recording, and chain sessions so recordings can run past 9.5 minutes.
6. **Add per-visitor limits** on recordings, to protect the free Gemini quota.
7. **Remove the cold start** with an always-on server or a faster-starting build.
8. **Add timestamps and export,** for example subtitles or PDF.
