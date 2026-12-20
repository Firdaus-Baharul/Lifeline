# Lifeline backend — FastAPI app with a single POST /ask endpoint.
#
# Flow: frontend sends transcribed speech text + language -> we build a
# system prompt that includes our hand-verified knowledge base -> Groq's
# free-tier Llama model generates a short, safe triage-style reply ->
# we return it as JSON for the frontend to display and speak aloud.
#
# NOTE: We intentionally do NOT use RAG / vector databases / embeddings.
# The knowledge base is small enough to fit directly in the prompt, which
# is simpler, faster, and more reliable for a hackathon. RAG is a planned
# future upgrade once the knowledge base grows.

import json
import os
from pathlib import Path

from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from groq import Groq
from pydantic import BaseModel

# Load GROQ_API_KEY from backend/.env (never hardcode or commit the real key)
load_dotenv()

app = FastAPI(title="Lifeline API")

# Serve the browser app from the same local server as the API. This means
# http://localhost:8000 opens Lifeline directly instead of a raw API response.
FRONTEND_DIR = Path(__file__).parent.parent / "frontend"
app.mount("/static", StaticFiles(directory=FRONTEND_DIR), name="static")

# Allow the frontend (opened as a local file or via live-server) to call us.
# Fine for local development / hackathon demo; tighten for real deployment.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# Load the hand-verified knowledge base once at startup
KNOWLEDGE_PATH = Path(__file__).parent / "knowledge.json"
with open(KNOWLEDGE_PATH, encoding="utf-8") as f:
    KNOWLEDGE = json.load(f)

# Turn the JSON entries into a plain-text block for the system prompt
knowledge_text = "\n".join(
    f"- Symptom: {entry['symptom']} | Guidance: {entry['guidance']} | Urgency: {entry['urgency']}"
    for entry in KNOWLEDGE["entries"]
)

SYSTEM_PROMPT = f"""You are Lifeline, a calm, simple health-guidance assistant for people with low literacy and limited access to doctors.

Rules you must always follow:
- Only use the verified information provided below. Do NOT invent medical facts.
- You are NOT a doctor and must NEVER give a diagnosis. You only give simple guidance.
- If symptoms sound serious, match a high-urgency entry, or you are unsure, ALWAYS tell the person to see a doctor or go to the nearest clinic immediately.
- Respond in short, simple sentences a person with low literacy can understand when read aloud.
- Respond in the SAME language as the user's message (English or Hindi).
- Keep answers to 2-4 short sentences. No lists, no headings, no special symbols — the answer will be spoken aloud.

Verified information:
{knowledge_text}
"""

# Friendly fallback messages when something goes wrong
FALLBACK = {
    "en": "Sorry, I could not answer right now. If you feel unwell, please see a doctor or visit the nearest clinic.",
    "hi": "माफ़ कीजिए, मैं अभी जवाब नहीं दे पाया। अगर आपकी तबीयत ठीक नहीं है, तो कृपया डॉक्टर से मिलें या नज़दीकी क्लिनिक जाएँ।",
}

EMPTY_INPUT = {
    "en": "I did not hear anything. Please press the microphone button and describe how you feel.",
    "hi": "मुझे कुछ सुनाई नहीं दिया। कृपया माइक बटन दबाकर बताएँ कि आप कैसा महसूस कर रहे हैं।",
}


class AskRequest(BaseModel):
    text: str
    language: str = "en"  # "en" or "hi"


@app.post("/ask")
def ask(req: AskRequest):
    lang = req.language if req.language in ("en", "hi") else "en"
    user_text = req.text.strip()

    if not user_text:
        return {"response": EMPTY_INPUT[lang]}

    api_key = os.getenv("GROQ_API_KEY")
    if not api_key:
        return {"response": FALLBACK[lang]}

    try:
        client = Groq(api_key=api_key)
        completion = client.chat.completions.create(
            model="llama-3.1-8b-instant",  # free-tier Groq model, very fast
            messages=[
                {"role": "system", "content": SYSTEM_PROMPT},
                {"role": "user", "content": user_text},
            ],
            temperature=0.3,  # low temperature = calmer, more predictable answers
            max_tokens=200,
        )
        answer = completion.choices[0].message.content.strip()
        return {"response": answer}
    except Exception:
        # Groq API down, rate-limited, bad key, etc. — never crash, always
        # return safe guidance instead.
        return {"response": FALLBACK[lang]}


@app.get("/")
def frontend():
    return FileResponse(FRONTEND_DIR / "index.html")


@app.get("/health")
def health_check():
    return {"status": "ok", "entries_loaded": len(KNOWLEDGE["entries"])}
