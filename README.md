# ❤️ Lifeline

**A free, voice-first AI health helper — speak your symptoms in your own language, hear simple, safe guidance back. No reading, no typing, no app install.**

---

## The Problem

Millions of people — rural and low-income families, elderly people, people with low literacy — cannot easily use text-based health apps. They may not read well, may not own a smartphone with data, or may not speak English. When they feel unwell, their choices are often "ignore it" or "travel far to a clinic," with nothing in between.

**Lifeline** fills that gap: press one big button, say how you feel in English or Hindi, and hear back simple triage guidance — *"this sounds urgent, see a doctor now"* vs *"this is likely minor, try this at home, but see a doctor if it gets worse."*

## Safety First (Core Principle)

- Lifeline **never diagnoses**. It gives triage-style guidance only.
- Answers are grounded in a small, **hand-written, human-verified knowledge file** ([backend/knowledge.json](backend/knowledge.json)) — the AI is instructed to never invent medical facts.
- For anything serious or uncertain, it always says: **see a doctor / go to the nearest clinic.**
- A permanent on-screen disclaimer reminds users this is general guidance, not medical care.

## Tech Stack (100% free — no paid tiers, no credit card anywhere)

| Part | Tool | Cost |
|---|---|---|
| Frontend | Plain HTML + CSS + vanilla JavaScript | Free |
| Speech-to-Text | Browser Web Speech API (`SpeechRecognition`) | Free, no key |
| Text-to-Speech | Browser Web Speech API (`SpeechSynthesis`) | Free, no key |
| AI reasoning | Groq API free tier (`llama-3.1-8b-instant`) | Free, no card |
| Backend | Python + FastAPI on `localhost:8000` | Free |
| Knowledge base | Hardcoded `knowledge.json` (15 verified entries) | Free |

> **Note on RAG:** RAG-based retrieval is a planned future upgrade; the current version uses a curated knowledge file for reliability and speed within hackathon constraints. No vector DBs or embeddings are used.

## How It Works

```
🎤 User speaks (English/Hindi)
      │  Web Speech API (SpeechRecognition) — in the browser, free
      ▼
📝 Transcribed text ──POST /ask──▶ FastAPI backend (localhost:8000)
                                        │  system prompt = safety rules
                                        │  + verified knowledge.json
                                        ▼
                                   Groq API (Llama 3.1, free tier)
                                        │
      ◀──── { "response": "..." } ──────┘
      ▼
🔊 Answer shown on screen AND spoken aloud (SpeechSynthesis)
```

## Setup

### 1. Get a free Groq API key
1. Go to [console.groq.com](https://console.groq.com) and sign up (free, **no credit card**).
2. Open **API Keys** → **Create API Key**, and copy it.

### 2. Backend
```bash
cd backend
python3 -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env            # then paste your real key into .env
uvicorn main:app --reload       # runs the app at http://localhost:8000
```

Quick test without the frontend:
```bash
curl -X POST http://localhost:8000/ask \
  -H "Content-Type: application/json" \
  -d '{"text": "I have a mild fever since yesterday", "language": "en"}'
```

### 3. Open Lifeline
Open [http://localhost:8000](http://localhost:8000) in **Google Chrome**. Chrome is required — the Web Speech API's speech recognition works best there.

Allow microphone access when asked.

## Demo Steps

1. Start the backend (`uvicorn main:app --reload`).
2. Open the frontend in Chrome and allow the microphone.
3. Press the big green button, say: *"I have a fever since last night."*
4. Watch the live transcript appear, then hear the spoken guidance.
5. Tap **हिंदी**, press the button again and speak in Hindi — the answer comes back in Hindi.
6. Try a serious symptom (*"I have chest pain"*) — Lifeline immediately urges going to a hospital.
7. Press **🔊 Play again** to replay the answer.

## Future Roadmap

- 📞 **Twilio phone-call integration** — works on any basic phone, no internet needed
- 💬 **WhatsApp Business API voice notes**
- 🌐 **More languages** (Tamil, Bengali, Telugu, Marathi, ...)
- 📚 **Expanded, doctor-reviewed knowledge base**
- 🔎 **RAG-based retrieval** for scalable knowledge (planned upgrade)
- 🏛️ **Government scheme + health-education modules**

## Disclaimer

Lifeline is **not** a substitute for professional medical advice, diagnosis, or treatment. It provides general guidance only. Always consult a qualified doctor for medical concerns. In an emergency, call your local emergency number immediately.
