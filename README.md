# VoiceLab — Voice AI Playground

An original interactive portfolio project by **Bhuvan M**, showcasing two fictional Indian voice agents.

- **Nandini** — captures workspace sales enquiries, team size, preferred location, move-in timeline and budget.
- **Arjun** — captures fitness studio appointment requests, service, date, time and preferred contact method.

Features: push-to-talk browser speech recognition, spoken agent replies, typed fallback, sample conversations, live transcript, validated CRM-style extraction, correction, opt-out and human hand-off dispositions, JSON export and responsive layout. No actual calls, bookings or CRM writes are performed.

## Run the free browser demo

Requires Node 18+ for tests and Python 3 for a local static server.

```bash
git clone -b bhuvan https://github.com/BhuvanM17/voice-ai-playground.git
cd voice-ai-playground
python -m http.server 8000
```

Open http://localhost:8000 and use Chrome or another speech-recognition-capable browser. Microphone access requires localhost or HTTPS and browser permission. Unsupported browsers can use typed replies. Agent voice availability and Indian accent depend on installed browser/system voices. Nandini automatically chooses a recognized female English voice and Arjun a recognized male English voice, preferring Indian English. Use Voice settings to pick another suitable voice, preview the sound, and change the default 1.10× speaking pace. Browsers do not expose standardized gender metadata; if a matching voice is unavailable, select a voice whose gender is not listed and preview it, or install a suitable device voice. The demo does not silently use a known opposite-gender voice. Speech recognition may use your browser provider's external service.

## Optional Gemini mode

The default browser demo uses a transparent rule-based state machine: no paid API or credentials are required. The optional FastAPI service adds Gemini-assisted structured extraction; the browser still validates extracted fields and manages the conversation. If the provider fails, the local engine continues.

```bash
python -m venv .venv
# Windows: .venv\Scripts\activate
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
# Configure GEMINI_API_KEY and GEMINI_MODEL in your environment
uvicorn server:app --host 127.0.0.1 --port 8000
```

Set GEMINI_MODEL to a model available in your Gemini Developer API account that supports JSON output. Never commit credentials. With both variables configured the UI enables model-assisted extraction. Use fictional information only; caller text is sent to the configured Google API in Gemini mode. For public deployment with Gemini enabled, add authentication, rate limiting, quotas and monitoring before exposing the API. This portfolio server is intended for local testing.

## Architecture

Browser speech recognition / text → optional FastAPI / Gemini extraction → deterministic validation and call flow → speech synthesis + transcript + local JSON output.

The agents use browser turn-taking, not a production real-time telephony connection. The CRM is a local simulation. No external CRM or call vendor is configured.

## Tests

```bash
npm test
python -m unittest discover -s tests
```

## Branches

- `main`: production baseline
- `development`: integration/testing baseline
- `bhuvan`: implementation branch

Deploy the static front end to GitHub Pages (select branch `bhuvan` and root) or a static hosting service after review. For the optional Gemini service, deploy the Python app separately with a secured environment.
