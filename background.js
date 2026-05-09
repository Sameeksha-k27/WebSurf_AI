// background.js - Service worker to handle command processing and communication

// Listen for messages from popup
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'processCommand') {
    processCommand(message.transcript);
  }
});

// Function to process the spoken command
async function processCommand(transcript) {
  const command = transcript.toLowerCase().trim();
  let action = null;

  // Send executing status to popup
  chrome.runtime.sendMessage({ action: 'commandExecuting' });

  // Parse command
  if (command.includes('scroll down')) {
    action = { type: 'scroll', direction: 'down' };
  } else if (command.includes('scroll up')) {
    action = { type: 'scroll', direction: 'up' };
  } else if (command.includes('scroll to top')) {
    action = { type: 'scroll', direction: 'top' };
  } else if (command.includes('scroll to bottom')) {
    action = { type: 'scroll', direction: 'bottom' };
  } else if (command.includes('go back')) {
    action = { type: 'navigate', direction: 'back' };
  } else if (command.includes('refresh page') || command.includes('reload')) {
    action = { type: 'navigate', direction: 'reload' };
  } else if (command.includes('zoom in')) {
    action = { type: 'zoom', direction: 'in' };
  } else if (command.includes('zoom out')) {
    action = { type: 'zoom', direction: 'out' };
  } else if (command.includes('open youtube')) {
    action = { type: 'open', url: 'https://www.youtube.com' };
  } else if (command.includes('open google')) {
    action = { type: 'open', url: 'https://www.google.com' };
  } else if (command.startsWith('search for ')) {
    const query = command.replace('search for ', '');
    action = { type: 'search', engine: 'google', query: query };
  } else if (command.startsWith('search youtube for ')) {
    const query = command.replace('search youtube for ', '');
    action = { type: 'search', engine: 'youtube', query: query };
  } else if (command.includes('click')) {
    // Extract what to click, e.g., "click login button" -> "login"
    const clickTarget = command.replace('click ', '').replace(' button', '').replace(' link', '');
    action = { type: 'click', target: clickTarget };
  } else {
    // Unknown command
    chrome.runtime.sendMessage({ action: 'unknownCommand' });
    return;
  }

  // Execute the action
  await executeAction(action);

  // Notify popup
  chrome.runtime.sendMessage({ action: 'commandProcessed', command: transcript });
}

// Function to execute the action on the active tab
async function executeAction(action) {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

    if (!tab) return;

    switch (action.type) {
      case 'scroll':
        await chrome.scripting.executeScript({
          target: { tabId: tab.id },
          func: scrollPage,
          args: [action.direction]
        });
        break;
      case 'navigate':
        if (action.direction === 'back') {
          await chrome.tabs.goBack(tab.id);
        } else if (action.direction === 'reload') {
          await chrome.tabs.reload(tab.id);
        }
        break;
      case 'zoom':
        const currentZoom = await chrome.tabs.getZoom(tab.id);
        const newZoom = action.direction === 'in' ? currentZoom * 1.2 : currentZoom / 1.2;
        await chrome.tabs.setZoom(tab.id, newZoom);
        break;
      case 'open':
        await chrome.tabs.update(tab.id, { url: action.url });
        break;
      case 'search':
        const searchUrl = action.engine === 'google'
          ? `https://www.google.com/search?q=${encodeURIComponent(action.query)}`
          : `https://www.youtube.com/results?search_query=${encodeURIComponent(action.query)}`;
        await chrome.tabs.update(tab.id, { url: searchUrl });
        break;
      case 'click':
        await chrome.scripting.executeScript({
          target: { tabId: tab.id },
          func: clickElement,
          args: [action.target]
        });
        break;
    }
  } catch (error) {
    console.error('Error executing action:', error);
  }
}

// Functions to be injected into the page
function scrollPage(direction) {
  const scrollAmount = window.innerHeight * 0.8; // Scroll 80% of viewport height
  switch (direction) {
    case 'down':
      window.scrollBy({ top: scrollAmount, behavior: 'smooth' });
      break;
    case 'up':
      window.scrollBy({ top: -scrollAmount, behavior: 'smooth' });
      break;
    case 'top':
      window.scrollTo({ top: 0, behavior: 'smooth' });
      break;
    case 'bottom':
      window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
      break;
  }
}

function clickElement(target) {
  // Find elements that might match the target
  const allElements = document.querySelectorAll('button, a, [role="button"], input[type="button"], input[type="submit"]');
  for (const el of allElements) {
    const text = el.textContent || el.value || el.placeholder || '';
    if (text.toLowerCase().includes(target.toLowerCase())) {
      el.click();
      return;
    }
  }

  // Also check for links and other clickable elements
  const clickableElements = document.querySelectorAll('*');
  for (const el of clickableElements) {
    if ((el.onclick || el.tagName === 'A' || el.tagName === 'BUTTON' || el.getAttribute('role') === 'button') &&
        el.textContent && el.textContent.toLowerCase().includes(target.toLowerCase())) {
      el.click();
      return;
    }
  }
}