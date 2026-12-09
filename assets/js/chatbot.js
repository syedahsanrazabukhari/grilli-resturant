'use strict';

/**
 * Grilli AI Assistant — Chatbot Widget
 * --------------------------------------------------
 * Vanilla JS chatbot for the Grilli restaurant site.
 * Calls the OpenAI API directly from the browser.
 *
 * IMPORTANT (read before recording / shipping):
 * This calls the OpenAI API directly from the browser. That means the
 * API key lives in the visitor's browser and can be read via dev tools.
 * That's fine for a local demo / screen recording, but do NOT deploy
 * this to a public production site as-is — for real traffic, move the
 * fetch call into a small server route / serverless function and keep
 * the key server-side only.
 */

(function () {
  const STORAGE_KEY = 'grilli_openai_key';

  const SYSTEM_PROMPT = `You are Auguste, the friendly virtual host for Grilli, an upscale restaurant known for amazing & delicious food.
You help guests with: making reservations, questions about the menu (steaks, seafood, pasta, desserts, wine list), opening hours, location/directions, dress code, and private event bookings.
Grilli is open Mon-Fri 11am-11pm and Sat-Sun 10am-12am. Reservations are recommended for parties of 4+.
Keep replies concise (2-4 sentences), warm, and elegant in tone. If you don't know something specific (like real-time table availability), politely suggest calling the restaurant directly or using the reservation form on the site.
Never invent prices or promises you can't verify.`;

  const QUICK_REPLIES = [
    'Book a table',
    "What's on the menu?",
    'Opening hours',
    'Where are you located?'
  ];

  const WELCOME_MESSAGE = "Good evening! 🍷 I'm Auguste, your Grilli host. Ask me about our menu, hours, or making a reservation.";

  let messages = [{ role: 'assistant', content: WELCOME_MESSAGE }];
  let apiKey = localStorage.getItem(STORAGE_KEY) || '';
  let isTyping = false;

  function buildWidget() {
    const wrapper = document.createElement('div');
    wrapper.className = 'chatbot-widget';
    wrapper.innerHTML = `
      <div class="chatbot-panel" data-chatbot-panel>
        <div class="chatbot-header">
          <div class="chatbot-header-info">
            <div class="chatbot-avatar">A</div>
            <div>
              <p class="chatbot-header-title">Auguste — Grilli Host</p>
              <p class="chatbot-header-status">Online now</p>
            </div>
          </div>
          <div class="chatbot-header-actions">
            <button class="chatbot-icon-btn" data-chatbot-newchat aria-label="New chat" title="New chat">
              <ion-icon name="refresh-outline"></ion-icon>
            </button>
            <button class="chatbot-icon-btn" data-chatbot-settings-toggle aria-label="Settings">
              <ion-icon name="settings-outline"></ion-icon>
            </button>
            <button class="chatbot-icon-btn" data-chatbot-close aria-label="Close chat">
              <ion-icon name="close-outline"></ion-icon>
            </button>
          </div>
        </div>

        <div class="chatbot-settings" data-chatbot-settings>
          <p class="chatbot-settings-label" data-chatbot-settings-label>Enter your OpenAI API key to activate the assistant</p>
          <div class="chatbot-settings-row">
            <input type="password" class="chatbot-key-input" placeholder="sk-..." data-chatbot-key-input>
            <button class="chatbot-save-btn" data-chatbot-save-key>Save</button>
          </div>
          <p class="chatbot-settings-note">Stored only in this browser (localStorage) for demo purposes. Never share your key publicly.</p>
          <button class="chatbot-clear-key" data-chatbot-clear-key style="display:none;">Remove saved key</button>
        </div>

        <div class="chatbot-messages" data-chatbot-messages></div>

        <div class="chatbot-input-area">
          <input type="text" class="chatbot-text-input" placeholder="Type your message..." data-chatbot-input>
          <button class="chatbot-send-btn" data-chatbot-send aria-label="Send message">
            <ion-icon name="send"></ion-icon>
          </button>
        </div>
      </div>

      <button class="chatbot-toggle-btn" data-chatbot-toggle aria-label="Open chat">
        <ion-icon name="chatbubble-ellipses-outline"></ion-icon>
      </button>
    `;
    document.body.appendChild(wrapper);
    return wrapper;
  }

  function renderMessages(container) {
    container.innerHTML = '';
    messages.forEach((m) => {
      const bubble = document.createElement('div');
      bubble.className = `chatbot-message ${m.role === 'user' ? 'user' : 'bot'}`;
      bubble.textContent = m.content;
      container.appendChild(bubble);
    });

    if (isTyping) {
      const typing = document.createElement('div');
      typing.className = 'chatbot-typing';
      typing.innerHTML = '<span></span><span></span><span></span>';
      container.appendChild(typing);
    }

    if (messages.length === 1 && !isTyping) {
      const quickWrap = document.createElement('div');
      quickWrap.className = 'chatbot-quick-replies';
      QUICK_REPLIES.forEach((q) => {
        const btn = document.createElement('button');
        btn.className = 'chatbot-quick-reply';
        btn.textContent = q;
        btn.addEventListener('click', () => sendMessage(q));
        quickWrap.appendChild(btn);
      });
      container.appendChild(quickWrap);
    }

    container.scrollTop = container.scrollHeight;
  }

  async function sendMessage(text) {
    const trimmed = (text || '').trim();
    const root = document.querySelector('[data-chatbot-messages]');
    const settingsPanel = document.querySelector('[data-chatbot-settings]');

    if (!trimmed || isTyping) return;

    if (!apiKey) {
      settingsPanel.classList.add('active');
      return;
    }

    messages.push({ role: 'user', content: trimmed });
    isTyping = true;
    renderMessages(root);

    const inputEl = document.querySelector('[data-chatbot-input]');
    if (inputEl) inputEl.value = '';

    try {
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`
        },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          messages: [
            { role: 'system', content: SYSTEM_PROMPT },
            ...messages.map((m) => ({ role: m.role, content: m.content }))
          ],
          temperature: 0.7,
          max_tokens: 300
        })
      });

      if (!res.ok) {
        const errBody = await res.json().catch(() => null);
        const msg =
          errBody?.error?.message ||
          (res.status === 401
            ? 'That API key looks invalid. Please check it and try again.'
            : 'Something went wrong reaching the assistant.');
        messages.push({ role: 'assistant', content: `⚠️ ${msg}` });
      } else {
        const data = await res.json();
        const reply = data?.choices?.[0]?.message?.content?.trim() || "Sorry, I didn't catch that — could you rephrase?";
        messages.push({ role: 'assistant', content: reply });
      }
    } catch (err) {
      messages.push({ role: 'assistant', content: '⚠️ I couldn\'t connect right now. Please check your connection and try again.' });
    } finally {
      isTyping = false;
      renderMessages(root);
    }
  }

  function initChatbot() {
    const widget = buildWidget();
    const panel = widget.querySelector('[data-chatbot-panel]');
    const toggleBtn = widget.querySelector('[data-chatbot-toggle]');
    const closeBtn = widget.querySelector('[data-chatbot-close]');
    const settingsToggleBtn = widget.querySelector('[data-chatbot-settings-toggle]');
    const settingsPanel = widget.querySelector('[data-chatbot-settings]');
    const settingsLabel = widget.querySelector('[data-chatbot-settings-label]');
    const keyInput = widget.querySelector('[data-chatbot-key-input]');
    const saveKeyBtn = widget.querySelector('[data-chatbot-save-key]');
    const clearKeyBtn = widget.querySelector('[data-chatbot-clear-key]');
    const messagesEl = widget.querySelector('[data-chatbot-messages]');
    const textInput = widget.querySelector('[data-chatbot-input]');
    const sendBtn = widget.querySelector('[data-chatbot-send]');
    const newChatBtn = widget.querySelector('[data-chatbot-newchat]');

    function refreshKeyUI() {
      settingsLabel.textContent = apiKey
        ? 'Update your OpenAI API key'
        : 'Enter your OpenAI API key to activate the assistant';
      clearKeyBtn.style.display = apiKey ? 'block' : 'none';
    }

    toggleBtn.addEventListener('click', () => {
      const isActive = panel.classList.toggle('active');
      toggleBtn.querySelector('ion-icon').setAttribute('name', isActive ? 'close-outline' : 'chatbubble-ellipses-outline');
      if (isActive && !apiKey) settingsPanel.classList.add('active');
    });

    closeBtn.addEventListener('click', () => {
      panel.classList.remove('active');
      toggleBtn.querySelector('ion-icon').setAttribute('name', 'chatbubble-ellipses-outline');
    });

    settingsToggleBtn.addEventListener('click', () => {
      settingsPanel.classList.toggle('active');
    });

    saveKeyBtn.addEventListener('click', () => {
      const val = keyInput.value.trim();
      if (!val) return;
      apiKey = val;
      localStorage.setItem(STORAGE_KEY, val);
      keyInput.value = '';
      settingsPanel.classList.remove('active');
      refreshKeyUI();
    });

    keyInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') saveKeyBtn.click();
    });

    clearKeyBtn.addEventListener('click', () => {
      apiKey = '';
      localStorage.removeItem(STORAGE_KEY);
      settingsPanel.classList.add('active');
      refreshKeyUI();
    });

    newChatBtn.addEventListener('click', () => {
      messages = [{ role: 'assistant', content: WELCOME_MESSAGE }];
      isTyping = false;
      renderMessages(messagesEl);
    });

    sendBtn.addEventListener('click', () => sendMessage(textInput.value));
    textInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') sendMessage(textInput.value);
    });

    refreshKeyUI();
    renderMessages(messagesEl);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initChatbot);
  } else {
    initChatbot();
  }
})();
