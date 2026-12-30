(() => {
  const startCallBtn = document.getElementById('startCallBtn');
  const interfaceSection = document.getElementById('interface');
  const chatForm = document.getElementById('chatForm');
  const chatInput = document.getElementById('chatInput');
  const chatStream = document.getElementById('chatStream');
  const micToggleBtn = document.getElementById('micToggleBtn');
  const onlineCountEl = document.getElementById('onlineCount');
  const viewerCountEl = document.getElementById('viewerCount');
  const likeCountEl = document.getElementById('likeCount');
  const paywallModal = document.getElementById('paywallModal');
  const closeModalBtn = document.getElementById('closeModalBtn');
  const confirmDemoBtn = document.getElementById('confirmDemoBtn');
  const toastEl = document.getElementById('toast');
  const heroVideo = document.getElementById('heroVideo');

  // Fade in optional local video file only when it successfully loads
  heroVideo?.addEventListener('canplay', () => {
    heroVideo.classList.add('is-ready');
  });

  let toastTimer;

  const showToast = (msg) => {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.hidden = true;
    }, 2600);
  };

  // Scroll smoothly to the live phone preview when clicking "Start Free Call"
  startCallBtn?.addEventListener('click', () => {
    interfaceSection?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    showToast('Connecting you to the live room preview...');
  });

  // Toggle mic audio-wave animation
  micToggleBtn?.addEventListener('click', () => {
    const isMuted = micToggleBtn.classList.toggle('is-muted');
    micToggleBtn.setAttribute('aria-pressed', String(!isMuted));
    showToast(isMuted ? 'Preview mic muted' : 'Preview mic live');
  });

  // Append chat bubbles cleanly
  const appendMessage = (author, text, variantClass = '') => {
    if (!chatStream) return;
    const bubble = document.createElement('div');
    bubble.className = `chat-bubble glass-chip ${variantClass}`.trim();

    const authorSpan = document.createElement('span');
    authorSpan.className = 'chat-bubble__author';
    authorSpan.textContent = author;

    const textSpan = document.createElement('span');
    textSpan.className = 'chat-bubble__text';
    textSpan.textContent = text;

    bubble.append(authorSpan, textSpan);
    chatStream.appendChild(bubble);

    while (chatStream.children.length > 3) {
      chatStream.removeChild(chatStream.firstElementChild);
    }
  };

  // Interactive preview chat input
  chatForm?.addEventListener('submit', (e) => {
    e.preventDefault();
    const msg = chatInput?.value.trim();
    if (!msg) return;
    appendMessage('You', msg, 'chat-bubble--user');
    chatInput.value = '';
    setTimeout(() => {
      appendMessage('Maya', 'Tap unlock to talk privately', 'chat-bubble--accent');
    }, 900);
  });

  // Gentle cycling ambient messages inside the phone preview
  const ambientMessages = [
    { author: 'Maya', text: 'Hey baby...', cls: '' },
    { author: 'Maya', text: 'Join me?', cls: 'chat-bubble--accent' },
    { author: 'Maya', text: 'Whisper mode is on', cls: '' },
    { author: 'System', text: 'Private room filling fast', cls: 'chat-bubble--accent' },
  ];
  let msgIdx = 1;
  setInterval(() => {
    msgIdx = (msgIdx + 1) % ambientMessages.length;
    const next = ambientMessages[msgIdx];
    appendMessage(next.author, next.text, next.cls);
  }, 4200);

  // Subtle fluctuating live counters for realism
  let online = 4218;
  let viewers = 312;
  let likes = 1840;
  setInterval(() => {
    online += Math.floor(Math.random() * 9) - 3;
    viewers = Math.max(240, viewers + Math.floor(Math.random() * 7) - 3);
    likes += Math.floor(Math.random() * 5);

    if (onlineCountEl) onlineCountEl.textContent = online.toLocaleString();
    if (viewerCountEl) viewerCountEl.textContent = String(viewers);
    if (likeCountEl) likeCountEl.textContent = `${(likes / 1000).toFixed(1)}k`;
  }, 3200);

  // Paywall preview modal open/close
  const openModal = () => {
    if (!paywallModal) return;
    paywallModal.hidden = false;
  };
  const closeModal = () => {
    if (!paywallModal) return;
    paywallModal.hidden = true;
  };

  document.querySelectorAll('[data-open-paywall]').forEach((btn) => {
    btn.addEventListener('click', openModal);
  });

  closeModalBtn?.addEventListener('click', closeModal);
  paywallModal?.addEventListener('click', (e) => {
    if (e.target === paywallModal) closeModal();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && paywallModal && !paywallModal.hidden) {
      closeModal();
    }
  });

  confirmDemoBtn?.addEventListener('click', () => {
    closeModal();
    showToast('Demo preview — billing is disabled.');
  });
})();
