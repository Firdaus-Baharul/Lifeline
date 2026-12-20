// Lifeline frontend logic.
// Flow: mic button -> Web Speech API (SpeechRecognition) turns speech into
// text -> we POST it to the FastAPI backend -> backend asks Groq (with the
// verified knowledge base) -> we show the answer AND speak it aloud with
// SpeechSynthesis. Everything runs on free, browser-native APIs.

const BACKEND_URL = "http://localhost:8000/ask";

// ---------- Elements ----------
const micBtn = document.getElementById("mic-btn");
const micIcon = document.getElementById("mic-icon");
const statusEl = document.getElementById("status");
const transcriptBox = document.getElementById("transcript-box");
const transcriptEl = document.getElementById("transcript");
const responseBox = document.getElementById("response-box");
const responseEl = document.getElementById("response");
const replayBtn = document.getElementById("replay-btn");
const langEnBtn = document.getElementById("lang-en");
const langHiBtn = document.getElementById("lang-hi");
const browserWarning = document.getElementById("browser-warning");

// ---------- Language state + UI strings ----------
// "en" or "hi". The Web Speech API needs full locale codes (en-IN / hi-IN).
let language = "en";

const UI_TEXT = {
  en: {
    idle: "Press the button and speak",
    listening: "Listening... speak now",
    thinking: "Thinking...",
    speaking: "Speaking...",
    micDenied: "Microphone blocked. Please allow microphone access.",
    noSpeech: "I did not hear you. Please try again.",
    networkError: "Could not reach Lifeline. Is the backend running?",
    youSaid: "You said:",
    lifelineSays: "Lifeline says:",
    playAgain: "Play again",
    disclaimer:
      "Lifeline gives general guidance only. Always see a doctor for real medical care. In an emergency, call your local emergency number immediately.",
  },
  hi: {
    idle: "बटन दबाएँ और बोलें",
    listening: "सुन रहा हूँ... अब बोलें",
    thinking: "सोच रहा हूँ...",
    speaking: "बोल रहा हूँ...",
    micDenied: "माइक्रोफ़ोन बंद है। कृपया माइक्रोफ़ोन की अनुमति दें।",
    noSpeech: "मुझे सुनाई नहीं दिया। कृपया फिर से बोलें।",
    networkError: "Lifeline से संपर्क नहीं हो पाया। क्या बैकएंड चालू है?",
    youSaid: "आपने कहा:",
    lifelineSays: "Lifeline कहता है:",
    playAgain: "फिर से सुनें",
    disclaimer:
      "Lifeline केवल सामान्य जानकारी देता है। असली इलाज के लिए हमेशा डॉक्टर से मिलें। आपातकाल में तुरंत अपने स्थानीय आपातकालीन नंबर पर कॉल करें।",
  },
};

const SPEECH_LANG = { en: "en-IN", hi: "hi-IN" };

let lastResponse = ""; // for the "Play again" button
let isListening = false;

// ---------- Browser support check ----------
// Web Speech API works best in Chrome. In unsupported browsers we show a
// warning and disable the mic button instead of silently failing.
const SpeechRecognition =
  window.SpeechRecognition || window.webkitSpeechRecognition;

if (!SpeechRecognition || !window.speechSynthesis) {
  browserWarning.classList.remove("hidden");
  micBtn.disabled = true;
}

// ---------- Speech recognition setup ----------
let recognition = null;

function startListening() {
  recognition = new SpeechRecognition();
  recognition.lang = SPEECH_LANG[language];
  recognition.continuous = false;      // stop automatically after one utterance
  recognition.interimResults = true;   // show words live while speaking

  isListening = true;
  micBtn.classList.add("listening");
  setStatus("listening");
  transcriptBox.classList.remove("hidden");
  transcriptEl.textContent = "";

  let finalTranscript = "";

  recognition.onresult = (event) => {
    let interim = "";
    for (const result of event.results) {
      if (result.isFinal) {
        finalTranscript += result[0].transcript;
      } else {
        interim += result[0].transcript;
      }
    }
    // Live transcript = trust: the user sees exactly what was understood
    transcriptEl.textContent = finalTranscript + interim;
  };

  recognition.onerror = (event) => {
    stopListeningUI();
    if (event.error === "not-allowed" || event.error === "service-not-allowed") {
      setStatus("micDenied");
    } else if (event.error === "no-speech") {
      setStatus("noSpeech");
    } else {
      setStatus("idle");
    }
  };

  recognition.onend = () => {
    stopListeningUI();
    const text = finalTranscript.trim();
    if (text) {
      askLifeline(text);
    } else if (statusEl.dataset.key === "listening") {
      setStatus("noSpeech");
    }
  };

  recognition.start();
}

function stopListeningUI() {
  isListening = false;
  micBtn.classList.remove("listening");
}

micBtn.addEventListener("click", () => {
  // Any tap also stops ongoing speech output — the user is in control
  window.speechSynthesis.cancel();
  if (isListening && recognition) {
    recognition.stop(); // onend fires and sends whatever was heard
  } else {
    startListening();
  }
});

// ---------- Backend call ----------
async function askLifeline(text) {
  setStatus("thinking");
  micBtn.disabled = true;

  try {
    const res = await fetch(BACKEND_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: text, language: language }),
    });
    const data = await res.json();
    showResponse(data.response);
  } catch (err) {
    setStatus("networkError");
  } finally {
    micBtn.disabled = false;
  }
}

// ---------- Show + speak the response ----------
function showResponse(text) {
  lastResponse = text;
  responseBox.classList.remove("hidden");
  responseEl.textContent = text;
  speak(text);
}

function speak(text) {
  window.speechSynthesis.cancel(); // stop anything already playing
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = SPEECH_LANG[language];
  utterance.rate = 0.95; // slightly slower = easier to follow

  // Prefer a voice matching the chosen language, if the device has one
  const voices = window.speechSynthesis.getVoices();
  const match = voices.find((v) => v.lang.startsWith(SPEECH_LANG[language])) ||
                voices.find((v) => v.lang.startsWith(language));
  if (match) utterance.voice = match;

  utterance.onstart = () => setStatus("speaking");
  utterance.onend = () => setStatus("idle");
  window.speechSynthesis.speak(utterance);
}

replayBtn.addEventListener("click", () => {
  if (lastResponse) speak(lastResponse);
});

// ---------- Language toggle ----------
function setLanguage(lang) {
  language = lang;
  langEnBtn.classList.toggle("active", lang === "en");
  langHiBtn.classList.toggle("active", lang === "hi");

  // Update all visible UI text to the chosen language
  document.getElementById("you-said-label").textContent = UI_TEXT[lang].youSaid;
  document.getElementById("lifeline-says-label").textContent = UI_TEXT[lang].lifelineSays;
  document.getElementById("replay-label").textContent = UI_TEXT[lang].playAgain;
  document.getElementById("disclaimer-text").textContent = UI_TEXT[lang].disclaimer;
  setStatus("idle");
}

langEnBtn.addEventListener("click", () => setLanguage("en"));
langHiBtn.addEventListener("click", () => setLanguage("hi"));

// ---------- Helpers ----------
function setStatus(key) {
  statusEl.dataset.key = key;
  statusEl.textContent = UI_TEXT[language][key];
}

// Some browsers load voices asynchronously — this warms up the list
window.speechSynthesis.onvoiceschanged = () => window.speechSynthesis.getVoices();

setLanguage("en");
