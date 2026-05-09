let recognition = null;
let isListening = false;

document.addEventListener("DOMContentLoaded", () => {
  const micBtn = document.getElementById("mic-btn");
  const statusEl = document.getElementById("status");
  const transcriptEl = document.getElementById("transcript");
  const historyEl = document.getElementById("history");

  function initRecognition() {
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      statusEl.textContent = "Speech recognition not supported";
      micBtn.disabled = true;
      return;
    }

    recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.lang = "en-US";

    recognition.onstart = () => {
      isListening = true;
      statusEl.textContent = "Listening...";
      micBtn.classList.add("listening");
      transcriptEl.textContent = "";
    };

    recognition.onresult = (event) => {
      const transcript = event.results[0][0].transcript;
      transcriptEl.textContent = `"${transcript}"`;
      statusEl.textContent = "Processing...";

      chrome.runtime.sendMessage({
        action: "processCommand",
        transcript: transcript,
      });
    };

    recognition.onerror = (event) => {
      console.error("Speech recognition error:", event.error);
      statusEl.textContent = "Error: " + event.error;
      stopListening();
    };

    recognition.onend = () => {
      stopListening();
    };
  }

  async function startListening() {
    if (isListening) return;

    try {
      // Request microphone permission
      await navigator.mediaDevices.getUserMedia({ audio: true });

      recognition.start();
    } catch (error) {
      console.error("Microphone permission denied or error:", error);

      if (error.name === "NotAllowedError") {
        statusEl.textContent =
          "Microphone permission dismissed/blocked. Allow microphone access and try again.";
      } else {
        statusEl.textContent = "Microphone error. Check settings.";
      }
    }
  }

  function stopListening() {
    if (!isListening) return;
    isListening = false;
    statusEl.textContent = "Ready";
    micBtn.classList.remove("listening");

    if (recognition) {
      recognition.stop();
    }
  }

  micBtn.addEventListener("click", () => {
    if (isListening) {
      stopListening();
    } else {
      startListening();
    }
  });

  chrome.runtime.onMessage.addListener((message) => {
    if (message.action === "commandProcessed") {
      statusEl.textContent = "Ready";
      if (message.command) {
        addToHistory(message.command);
      }
    } else if (message.action === "commandExecuting") {
      statusEl.textContent = "Executing Command...";
    } else if (message.action === "unknownCommand") {
      statusEl.textContent = "Unknown command";
      transcriptEl.textContent = "";
    }
  });

  function addToHistory(command) {
    const div = document.createElement("div");
    div.textContent = command;
    historyEl.appendChild(div);

    while (historyEl.children.length > 10) {
      historyEl.removeChild(historyEl.firstChild);
    }
  }

  initRecognition();
});