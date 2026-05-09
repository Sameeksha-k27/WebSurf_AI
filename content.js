// content.js - Handles in-page speech recognition, persistent listening, and stop button overlay

let recognition = null;
let isListening = false;
let micStream = null;
let zoomLevel = 1;
const overlayId = 'websurf-ai-stop-overlay';

function createStopOverlay() {
  if (document.getElementById(overlayId)) {
    return;
  }

  const overlay = document.createElement('button');
  overlay.id = overlayId;
  overlay.textContent = 'Stop listening';
  overlay.style.position = 'fixed';
  overlay.style.top = '12px';
  overlay.style.right = '12px';
  overlay.style.zIndex = '2147483647';
  overlay.style.padding = '12px 18px';
  overlay.style.backgroundColor = '#ff4757';
  overlay.style.color = '#ffffff';
  overlay.style.border = 'none';
  overlay.style.borderRadius = '999px';
  overlay.style.boxShadow = '0 12px 24px rgba(0,0,0,0.25)';
  overlay.style.cursor = 'pointer';
  overlay.style.fontSize = '14px';
  overlay.style.fontFamily = 'Arial, sans-serif';
  overlay.style.backdropFilter = 'blur(10px)';
  overlay.style.opacity = '0.95';

  overlay.addEventListener('click', stopRecognition);
  document.body.appendChild(overlay);
}

function removeStopOverlay() {
  const overlay = document.getElementById(overlayId);
  if (overlay) {
    overlay.remove();
  }
}

function showPageToast(message) {
  let toast = document.getElementById('websurf-ai-toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'websurf-ai-toast';
    toast.style.position = 'fixed';
    toast.style.bottom = '16px';
    toast.style.right = '16px';
    toast.style.padding = '12px 18px';
    toast.style.backgroundColor = 'rgba(0,0,0,0.85)';
    toast.style.color = '#fff';
    toast.style.borderRadius = '12px';
    toast.style.fontSize = '13px';
    toast.style.fontFamily = 'Arial, sans-serif';
    toast.style.maxWidth = '320px';
    toast.style.zIndex = '2147483647';
    toast.style.boxShadow = '0 12px 24px rgba(0,0,0,0.25)';
    document.body.appendChild(toast);
  }

  toast.textContent = message;
  toast.style.opacity = '1';

  window.clearTimeout(window.websurfAiToastTimeout);
  window.websurfAiToastTimeout = window.setTimeout(() => {
    toast.style.opacity = '0';
    window.setTimeout(() => {
      if (toast.parentElement) {
        toast.remove();
      }
    }, 300);
  }, 2500);
}

async function startRecognition() {
  if (isListening) {
    showPageToast('Already listening');
    return;
  }

  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    showPageToast('Speech recognition not supported in this browser');
    return;
  }

  try {
    micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
  } catch (error) {
    console.error('Microphone access error:', error);
    showPageToast('Microphone access denied. Allow access and try again.');
    return;
  }

  recognition = new SpeechRecognition();
  recognition.continuous = true;
  recognition.interimResults = false;
  recognition.lang = 'en-US';

  recognition.onstart = () => {
    isListening = true;
    createStopOverlay();
    showPageToast('Listening... Say a command');
  };

  recognition.onresult = (event) => {
    const transcript = event.results[event.resultIndex][0].transcript.trim();
    if (transcript) {
      executeVoiceCommand(transcript);
    }
  };

  recognition.onerror = (event) => {
    console.error('Speech recognition error:', event.error);
    if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
      showPageToast('Microphone permission blocked. Please allow access.');
    } else {
      showPageToast('Speech recognition error: ' + event.error);
    }
    stopRecognition();
  };

  recognition.onend = () => {
    stopRecognition();
  };

  recognition.start();
}

function stopRecognition() {
  if (!isListening) {
    return;
  }
  isListening = false;

  if (recognition) {
    recognition.stop();
    recognition = null;
  }

  if (micStream) {
    micStream.getTracks().forEach((track) => track.stop());
    micStream = null;
  }

  removeStopOverlay();
  showPageToast('Voice listening stopped');
}

function executeVoiceCommand(transcript) {
  const command = transcript.toLowerCase();
  console.log('Websurf AI command:', command);

  if (command.includes('scroll down')) {
    window.scrollBy({ top: window.innerHeight * 0.8, behavior: 'smooth' });
    showPageToast('Scrolling down');
  } else if (command.includes('scroll up')) {
    window.scrollBy({ top: -window.innerHeight * 0.8, behavior: 'smooth' });
    showPageToast('Scrolling up');
  } else if (command.includes('scroll to top')) {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    showPageToast('Scrolling to top');
  } else if (command.includes('scroll to bottom')) {
    window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'smooth' });
    showPageToast('Scrolling to bottom');
  } else if (command.includes('go back')) {
    window.history.back();
    showPageToast('Going back');
  } else if (command.includes('refresh page') || command.includes('reload')) {
    window.location.reload();
  } else if (command.includes('zoom in')) {
    zoomLevel = Math.min(2.5, zoomLevel + 0.15);
    document.documentElement.style.zoom = zoomLevel;
    showPageToast('Zooming in');
  } else if (command.includes('zoom out')) {
    zoomLevel = Math.max(0.5, zoomLevel - 0.15);
    document.documentElement.style.zoom = zoomLevel;
    showPageToast('Zooming out');
  } else if (command.includes('open youtube')) {
    window.location.href = 'https://www.youtube.com';
  } else if (command.includes('open google')) {
    window.location.href = 'https://www.google.com';
  } else if (command.startsWith('search youtube for ')) {
    const query = command.replace('search youtube for ', '').trim();
    if (query) {
      window.location.href = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
    }
  } else if (command.startsWith('search for ')) {
    const query = command.replace('search for ', '').trim();
    if (query) {
      window.location.href = `https://www.google.com/search?q=${encodeURIComponent(query)}`;
    }
  } else if (command.includes('click')) {
    const clickTarget = command.replace('click', '').replace('button', '').replace('link', '').trim();
    const clicked = clickElement(clickTarget);
    showPageToast(clicked ? `Clicked ${clickTarget}` : `Could not find ${clickTarget}`);
  } else {
    showPageToast('Command not recognized: ' + transcript);
  }
}

function clickElement(target) {
  if (!target) {
    return false;
  }

  const candidates = Array.from(document.querySelectorAll('button, a, [role="button"], input[type="button"], input[type="submit"]'));
  const normalizedTarget = target.toLowerCase();

  for (const el of candidates) {
    const text = (el.textContent || el.value || el.getAttribute('aria-label') || '').toLowerCase();
    if (text.includes(normalizedTarget)) {
      el.click();
      return true;
    }
  }

  const allElements = Array.from(document.querySelectorAll('*'));
  for (const el of allElements) {
    const text = (el.textContent || '').toLowerCase();
    if (text.includes(normalizedTarget) && (el.tagName === 'A' || el.tagName === 'BUTTON' || el.getAttribute('role') === 'button')) {
      el.click();
      return true;
    }
  }

  return false;
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'startListening') {
    startRecognition();
  }
});