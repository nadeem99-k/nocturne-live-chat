(() => {
  // App state
  let currentUser = null;
  let eventSource = null;
  let localStream = null;
  let peerConnection = null;
  let currentRoomId = null;
  let currentPartner = null;
  let isDemoCall = false;
  let demoPaywallTimer = null;
  let demoReactTimer = null;
  let micEnabled = true;
  let camEnabled = true;
  let facingMode = 'user';
  let activePage = 'video';
  let onlineUsers = [];
  let userFilter = 'all';
  let selectedTheme = 'purple';
  let soundEnabled = localStorage.getItem('nocturne_sound') !== '0';
  let callTimerInterval = null;
  let callStartTs = 0;
  let audioContext = null;
  let speakingRaf = null;
  const STORAGE_KEY = 'nocturne_profile_v1';

  // Messenger state
  let activeConvId = 'global'; // 'global' or peer userId
  let globalMessages = [];
  const dmCache = new Map();       // peerId -> messages[]
  const unreadCounts = new Map();  // 'global' or peerId -> number
  const lastPreviews = new Map();  // peerId -> text
  let typingTimer = null;
  let isTypingSent = false;
  let incomingCaller = null;

  const ICE_CONFIG = {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
    ],
  };

  // DOM
  const gateScreen = document.getElementById('gateScreen');
  const appShell = document.getElementById('appShell');
  const joinForm = document.getElementById('joinForm');
  const nameInput = document.getElementById('nameInput');
  const ageInput = document.getElementById('ageInput');
  const genderSelect = document.getElementById('genderSelect');
  const lookingForSelect = document.getElementById('lookingForSelect');
  const confirmAdult = document.getElementById('confirmAdult');
  const joinError = document.getElementById('joinError');
  const gateOnline = document.getElementById('gateOnline');
  const onlineCount = document.getElementById('onlineCount');
  const stageOnlineCount = document.getElementById('stageOnlineCount');
  const stageCallsCount = document.getElementById('stageCallsCount');
  const demoCallAura = document.getElementById('demoCallAura');
  const demoCallAvatar = document.getElementById('demoCallAvatar');

  const pageVideo = document.getElementById('pageVideo');
  const pageChats = document.getElementById('pageChats');
  const pageProfile = document.getElementById('pageProfile');
  const deskChatBadge = document.getElementById('deskChatBadge');
  const mobChatBadge = document.getElementById('mobChatBadge');

  // Video elements
  const remoteVideo = document.getElementById('remoteVideo');
  const localVideo = document.getElementById('localVideo');
  const stageOverlay = document.getElementById('stageOverlay');
  const searchSpinner = document.getElementById('searchSpinner');
  const stageTitle = document.getElementById('stageTitle');
  const stageSub = document.getElementById('stageSub');
  const mediaWarning = document.getElementById('mediaWarning');
  const videoHud = document.getElementById('videoHud');
  const partnerAvatar = document.getElementById('partnerAvatar');
  const partnerName = document.getElementById('partnerName');
  const partnerMeta = document.getElementById('partnerMeta');
  const camOffOverlay = document.getElementById('camOffOverlay');
  const localPip = document.getElementById('localPip');
  const flipCamBtn = document.getElementById('flipCamBtn');
  const callTimerEl = document.getElementById('callTimer');
  const reactionsLayer = document.getElementById('reactionsLayer');
  const previewBar = document.getElementById('previewBar');
  const previewBarFill = document.getElementById('previewBarFill');
  const reactionBar = document.getElementById('reactionBar');
  const micBtn = document.getElementById('micBtn');
  const micLabel = document.getElementById('micLabel');
  const camBtn = document.getElementById('camBtn');
  const camLabel = document.getElementById('camLabel');
  const matchBtn = document.getElementById('matchBtn');
  const matchBtnLabel = document.getElementById('matchBtnLabel');
  const openPartnerChatBtn = document.getElementById('openPartnerChatBtn');
  const stopBtn = document.getElementById('stopBtn');

  // Messenger elements
  const messenger = document.getElementById('messenger');
  const onlineUsersCount = document.getElementById('onlineUsersCount');
  const onlineUsersList = document.getElementById('onlineUsersList');
  const userSearchInput = document.getElementById('userSearchInput');
  const globalConvItem = document.getElementById('globalConvItem');
  const globalUnreadBadge = document.getElementById('globalUnreadBadge');
  const globalPreview = document.getElementById('globalPreview');
  const backToListBtn = document.getElementById('backToListBtn');
  const threadAvatar = document.getElementById('threadAvatar');
  const threadName = document.getElementById('threadName');
  const threadStatus = document.getElementById('threadStatus');
  const directCallBtn = document.getElementById('directCallBtn');
  const threadMessages = document.getElementById('threadMessages');
  const typingIndicator = document.getElementById('typingIndicator');
  const chatForm = document.getElementById('chatForm');
  const chatInput = document.getElementById('chatInput');

  // Profile elements
  const profileAvatar = document.getElementById('profileAvatar');
  const profileName = document.getElementById('profileName');
  const profileSub = document.getElementById('profileSub');
  const profileForm = document.getElementById('profileForm');
  const editNameInput = document.getElementById('editNameInput');
  const editLookingForSelect = document.getElementById('editLookingForSelect');
  const editMoodSelect = document.getElementById('editMoodSelect');
  const themePicker = document.getElementById('themePicker');
  const soundToggle = document.getElementById('soundToggle');
  const copyInviteBtn = document.getElementById('copyInviteBtn');
  const openVipFromProfileBtn = document.getElementById('openVipFromProfileBtn');
  const vipBadge = document.getElementById('vipBadge');
  const logoutBtn = document.getElementById('logoutBtn');

  // Payment modal elements
  const paymentModal = document.getElementById('paymentModal');
  const closePayModalBtn = document.getElementById('closePayModalBtn');
  const copyEpBtn = document.getElementById('copyEpBtn');
  const paymentForm = document.getElementById('paymentForm');
  const paySenderInput = document.getElementById('paySenderInput');
  const payTrxInput = document.getElementById('payTrxInput');
  const payScreenshotInput = document.getElementById('payScreenshotInput');
  const payPreviewImg = document.getElementById('payPreviewImg');
  const payError = document.getElementById('payError');
  const submitPayBtn = document.getElementById('submitPayBtn');
  const paySubtitle = document.getElementById('paySubtitle');
  let selectedScreenshotData = '';

  // Incoming call modal
  const incomingCallModal = document.getElementById('incomingCallModal');
  const callerAvatar = document.getElementById('callerAvatar');
  const callerTitle = document.getElementById('callerTitle');
  const callerSub = document.getElementById('callerSub');
  const acceptCallBtn = document.getElementById('acceptCallBtn');
  const declineCallBtn = document.getElementById('declineCallBtn');

  const toastEl = document.getElementById('toast');
  const dmNotif = document.getElementById('dmNotif');
  const dmNotifAvatar = document.getElementById('dmNotifAvatar');
  const dmNotifName = document.getElementById('dmNotifName');
  const dmNotifText = document.getElementById('dmNotifText');
  const dmNotifBody = document.getElementById('dmNotifBody');
  const dmNotifReplyBtn = document.getElementById('dmNotifReplyBtn');
  const dmNotifCloseBtn = document.getElementById('dmNotifCloseBtn');
  let notifPeerId = null;
  let notifTimer = null;

  const showDmNotification = (peerId, msg) => {
    notifPeerId = peerId;
    const theme = msg.senderTheme || 'purple';
    dmNotifAvatar.className = `dm-notif__avatar theme-${theme}`;
    dmNotifAvatar.innerHTML = `${(msg.senderName || '?')[0].toUpperCase()}<span class="dm-notif__dot"></span>`;
    dmNotifName.textContent = `${msg.senderName}${msg.senderAge ? `, ${msg.senderAge}` : ''}`;
    dmNotifText.textContent = msg.text;
    dmNotif.hidden = false;
    clearTimeout(notifTimer);
    notifTimer = setTimeout(() => { dmNotif.hidden = true; }, 5200);
  };

  const openFromNotif = () => {
    if (!notifPeerId) return;
    dmNotif.hidden = true;
    goToPage('chats');
    openConversation(notifPeerId);
  };
  dmNotifReplyBtn?.addEventListener('click', openFromNotif);
  dmNotifBody?.addEventListener('click', openFromNotif);
  dmNotifCloseBtn?.addEventListener('click', () => { dmNotif.hidden = true; });
  let toastTimer;
  const showToast = (text) => {
    toastEl.textContent = text;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toastEl.hidden = true; }, 2600);
  };

  const apiPost = async (url, body) => {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(data.error || 'Request failed');
      err.status = res.status;
      err.code = data.code;
      err.paymentStatus = data.paymentStatus;
      throw err;
    }
    return data;
  };

  const openPaymentModal = (reasonText) => {
    if (reasonText) paySubtitle.textContent = reasonText;
    payError.hidden = true;
    paymentModal.hidden = false;
  };

  const formatTime = (ts) => new Date(ts || Date.now()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  // Subtle Web Audio notification chime (no external MP3 needed)
  const playChime = (freq = 640, dur = 0.14) => {
    if (!soundEnabled) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!audioContext) audioContext = new AC();
      const osc = audioContext.createOscillator();
      const gain = audioContext.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, audioContext.currentTime);
      gain.gain.setValueAtTime(0.06, audioContext.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, audioContext.currentTime + dur);
      osc.connect(gain);
      gain.connect(audioContext.destination);
      osc.start();
      osc.stop(audioContext.currentTime + dur);
    } catch {}
  };

  // Call timer helpers
  const startCallTimer = () => {
    stopCallTimer();
    callStartTs = Date.now();
    callTimerEl.textContent = '00:00';
    callTimerInterval = setInterval(() => {
      const sec = Math.floor((Date.now() - callStartTs) / 1000);
      const m = String(Math.floor(sec / 60)).padStart(2, '0');
      const s = String(sec % 60).padStart(2, '0');
      callTimerEl.textContent = `${m}:${s}`;
    }, 1000);
  };
  const stopCallTimer = () => {
    if (callTimerInterval) clearInterval(callTimerInterval);
    callTimerInterval = null;
    callTimerEl.textContent = '00:00';
  };

  // Speaking glow indicator via Web Audio AnalyserNode
  const startSpeakingDetector = (stream) => {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC || !stream.getAudioTracks().length) return;
      if (!audioContext) audioContext = new AC();
      const src = audioContext.createMediaStreamSource(stream);
      const analyser = audioContext.createAnalyser();
      analyser.fftSize = 256;
      src.connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);
      const loop = () => {
        if (!localStream || !micEnabled) {
          localPip.classList.remove('is-speaking');
        } else {
          analyser.getByteFrequencyData(data);
          let sum = 0;
          for (let i = 0; i < data.length; i += 1) sum += data[i];
          const avg = sum / data.length;
          localPip.classList.toggle('is-speaking', avg > 24);
        }
        speakingRaf = requestAnimationFrame(loop);
      };
      if (speakingRaf) cancelAnimationFrame(speakingRaf);
      loop();
    } catch {}
  };

  const updateStatsDisplay = (stats) => {
    if (!stats) return;
    const onlineTxt = Number(stats.online || 0).toLocaleString();
    const callsTxt = Number(stats.activeRooms || 0).toLocaleString();
    onlineCount.textContent = onlineTxt;
    gateOnline.textContent = onlineTxt;
    if (stageOnlineCount) stageOnlineCount.textContent = onlineTxt;
    if (stageCallsCount) stageCallsCount.textContent = callsTxt;
  };

  // Fetch initial count on gate screen
  fetch('/api/stats').then((r) => r.json()).then(updateStatsDisplay).catch(() => {});

  // ---------- Page Navigation ----------
  const goToPage = (page) => {
    activePage = page;
    pageVideo.hidden = page !== 'video';
    pageChats.hidden = page !== 'chats';
    pageProfile.hidden = page !== 'profile';

    document.querySelectorAll('[data-page]').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.page === page);
    });

    if (page === 'chats') {
      if (activeConvId === 'global') {
        unreadCounts.set('global', 0);
        updateUnreadBadges();
      }
      threadMessages.scrollTop = threadMessages.scrollHeight;
    }
  };

  document.querySelectorAll('[data-page]').forEach((btn) => {
    btn.addEventListener('click', () => goToPage(btn.dataset.page));
  });

  // ---------- Unread Badges ----------
  const updateUnreadBadges = () => {
    let total = 0;
    for (const val of unreadCounts.values()) total += val;

    deskChatBadge.textContent = String(total);
    deskChatBadge.hidden = total === 0;
    mobChatBadge.textContent = String(total);
    mobChatBadge.hidden = total === 0;

    const gUnread = unreadCounts.get('global') || 0;
    globalUnreadBadge.textContent = String(gUnread);
    globalUnreadBadge.hidden = gUnread === 0;
  };

  // Spawn floating animated emoji on video stage
  const spawnFloatingEmoji = (emoji) => {
    if (!reactionsLayer) return;
    const node = document.createElement('span');
    node.className = 'floating-emoji';
    node.textContent = emoji;
    node.style.left = `${16 + Math.random() * 68}%`;
    reactionsLayer.appendChild(node);
    setTimeout(() => node.remove(), 2200);
  };

  // ---------- Render Conversation List ----------
  const renderUsersList = () => {
    const query = (userSearchInput?.value || '').trim().toLowerCase();
    const others = onlineUsers.filter((u) => {
      if (!currentUser || u.id === currentUser.id) return false;
      if (userFilter === 'woman' && u.gender !== 'woman') return false;
      if (userFilter === 'man' && u.gender !== 'man') return false;
      if (userFilter === 'ready' && u.busy) return false;
      if (query && !u.name.toLowerCase().includes(query)) return false;
      return true;
    });
    onlineUsersCount.textContent = String(onlineUsers.filter((u) => currentUser && u.id !== currentUser.id).length);

    if (others.length === 0) {
      onlineUsersList.innerHTML = query || userFilter !== 'all'
        ? '<div class="empty-hint">No matching users right now.</div>'
        : '<div class="empty-hint">No other users online yet. Open a second tab or share the invite link!</div>';
      return;
    }

    onlineUsersList.innerHTML = '';
    others.forEach((u) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `conv-item ${activeConvId === u.id ? 'is-active' : ''}`.trim();
      btn.addEventListener('click', () => openConversation(u.id));

      const avatar = document.createElement('span');
      avatar.className = `conv-avatar theme-${u.theme || 'purple'}`;
      avatar.textContent = (u.name || '?')[0].toUpperCase();
      const dot = document.createElement('span');
      dot.className = 'online-dot';
      avatar.appendChild(dot);

      const meta = document.createElement('span');
      meta.className = 'conv-meta';

      const top = document.createElement('span');
      top.className = 'conv-top';
      const name = document.createElement('span');
      name.className = 'conv-name';
      name.textContent = `${u.name}, ${u.age}`;
      top.appendChild(name);

      const unread = unreadCounts.get(u.id) || 0;
      if (unread > 0) {
        const badge = document.createElement('span');
        badge.className = 'conv-badge';
        badge.textContent = String(unread);
        top.appendChild(badge);
      }

      const preview = document.createElement('span');
      preview.className = 'conv-preview';
      preview.textContent = lastPreviews.get(u.id) || (u.busy ? 'In a video call' : (u.mood || 'Online • Tap to message'));

      meta.append(top, preview);
      btn.append(avatar, meta);
      onlineUsersList.appendChild(btn);
    });
  };

  // ---------- Render Messages ----------
  const renderThreadMessages = () => {
    threadMessages.innerHTML = '';
    const list = activeConvId === 'global' ? globalMessages : (dmCache.get(activeConvId) || []);

    if (list.length === 0) {
      const sys = document.createElement('div');
      sys.className = 'msg-sys';
      sys.textContent = activeConvId === 'global'
        ? 'Welcome to Global Lounge. Say hi!'
        : 'Start the conversation with a message.';
      threadMessages.appendChild(sys);
      return;
    }

    list.forEach((msg) => appendMsgNode(msg));
    threadMessages.scrollTop = threadMessages.scrollHeight;
  };

  const appendMsgNode = (msg) => {
    const isSelf = currentUser && msg.senderId === currentUser.id;
    const wrap = document.createElement('div');
    wrap.className = `msg ${isSelf ? 'msg--self' : ''}`.trim();

    const head = document.createElement('div');
    head.className = 'msg__head';
    const author = document.createElement('span');
    author.className = 'msg__author';
    author.textContent = isSelf ? 'You' : `${msg.senderName}${msg.senderAge ? `, ${msg.senderAge}` : ''}`;
    const time = document.createElement('span');
    time.className = 'msg__time';
    time.textContent = formatTime(msg.timestamp);
    if (isSelf && activeConvId !== 'global') {
      const tick = document.createElement('span');
      tick.className = `msg__tick ${msg.read ? 'is-read' : ''}`.trim();
      tick.textContent = msg.read ? '✓✓' : '✓';
      tick.dataset.tick = msg.id || '';
      time.appendChild(tick);
    }
    head.append(author, time);

    const text = document.createElement('div');
    text.className = 'msg__text';
    text.textContent = msg.text;

    wrap.append(head, text);
    threadMessages.appendChild(wrap);
    threadMessages.scrollTop = threadMessages.scrollHeight;
  };

  // ---------- Open Global or DM Conversation ----------
  const openConversation = async (convId) => {
    activeConvId = convId;
    typingIndicator.hidden = true;
    unreadCounts.set(convId, 0);
    updateUnreadBadges();

    globalConvItem.classList.toggle('is-active', convId === 'global');
    messenger.classList.add('show-thread');

    if (convId === 'global') {
      threadAvatar.textContent = '#';
      threadAvatar.className = 'conv-avatar conv-avatar--global';
      threadName.textContent = 'Global Lounge';
      threadStatus.textContent = 'Public room • All online users';
      directCallBtn.hidden = true;
      chatInput.placeholder = 'Message everyone...';
      renderThreadMessages();
      renderUsersList();
      return;
    }

    const peer = onlineUsers.find((u) => u.id === convId);
    threadAvatar.textContent = peer ? peer.name[0].toUpperCase() : '?';
    threadAvatar.className = 'conv-avatar';
    threadName.textContent = peer ? `${peer.name}, ${peer.age}` : 'Offline user';
    threadStatus.textContent = peer ? (peer.busy ? 'In a call' : 'Online now') : 'Offline';
    directCallBtn.hidden = !peer;
    chatInput.placeholder = peer ? `Message ${peer.name}...` : 'Message...';

    // Load DM history from server and mark read
    if (currentUser) {
      try {
        const res = await fetch(`/api/dm/history?userId=${encodeURIComponent(currentUser.id)}&peerId=${encodeURIComponent(convId)}`);
        const data = await res.json();
        if (Array.isArray(data.messages)) {
          dmCache.set(convId, data.messages);
        }
        apiPost('/api/dm/read', { userId: currentUser.id, peerId: convId }).catch(() => {});
      } catch {}
    }

    renderThreadMessages();
    renderUsersList();
  };

  globalConvItem.addEventListener('click', () => openConversation('global'));
  backToListBtn.addEventListener('click', () => {
    messenger.classList.remove('show-thread');
  });

  // Direct Video Call from inside a DM thread
  directCallBtn.addEventListener('click', async () => {
    if (!currentUser || activeConvId === 'global') return;
    await initLocalMedia();
    try {
      await apiPost('/api/call/invite', { userId: currentUser.id, targetId: activeConvId });
      showToast('Calling...');
    } catch (err) {
      showToast(err.message);
    }
  });

  // Send message (Global or DM)
  chatForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const text = chatInput.value.trim();
    if (!text || !currentUser) return;
    chatInput.value = '';
    sendDmTyping(false);

    try {
      if (activeConvId === 'global') {
        await apiPost('/api/chat/global', { userId: currentUser.id, text });
      } else {
        await apiPost('/api/dm/send', { userId: currentUser.id, targetId: activeConvId, text });
      }
    } catch (err) {
      if (err.code === 'PAYWALL_REQUIRED' || err.status === 402) {
        chatInput.value = text;
        const msg = err.paymentStatus === 'pending'
          ? 'Your payment screenshot is pending approval. Please wait for admin approval.'
          : 'Your free reply is used! Pay via Easypaisa & upload your screenshot to unlock unlimited chat.';
        openPaymentModal(msg);
      } else {
        showToast(err.message);
      }
    }
  });

  const sendDmTyping = (typing) => {
    if (!currentUser || activeConvId === 'global' || isTypingSent === typing) return;
    isTypingSent = typing;
    apiPost('/api/dm/typing', { userId: currentUser.id, targetId: activeConvId, typing }).catch(() => {});
  };

  chatInput.addEventListener('input', () => {
    sendDmTyping(true);
    clearTimeout(typingTimer);
    typingTimer = setTimeout(() => sendDmTyping(false), 1200);
  });

  userSearchInput?.addEventListener('input', renderUsersList);

  document.querySelectorAll('.chip[data-filter]').forEach((chip) => {
    chip.addEventListener('click', () => {
      userFilter = chip.dataset.filter || 'all';
      document.querySelectorAll('.chip[data-filter]').forEach((c) => {
        c.classList.toggle('is-active', c === chip);
      });
      renderUsersList();
    });
  });

  document.querySelectorAll('.emoji-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      chatInput.value += btn.dataset.emoji || '';
      chatInput.focus();
    });
  });

  document.querySelectorAll('.ice-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      chatInput.value = btn.dataset.ice || '';
      chatInput.focus();
    });
  });

  document.querySelectorAll('.react-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const emoji = btn.dataset.react || '❤️';
      if (isDemoCall) {
        spawnFloatingEmoji(emoji);
        return;
      }
      if (!currentUser || !currentRoomId) return;
      apiPost('/api/call/reaction', { userId: currentUser.id, emoji }).catch(() => {});
    });
  });

  // ---------- Local Media (Simple Camera & Mic) ----------
  const initLocalMedia = async () => {
    if (localStream) return localStream;
    try {
      localStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode },
        audio: true,
      });
      localVideo.srcObject = localStream;
      mediaWarning.hidden = true;
      camOffOverlay.hidden = camEnabled;
      startSpeakingDetector(localStream);
      return localStream;
    } catch {
      mediaWarning.textContent = 'Camera/Mic blocked. Chat still works normally!';
      mediaWarning.hidden = false;
      camOffOverlay.hidden = false;
      return null;
    }
  };

  flipCamBtn?.addEventListener('click', async () => {
    if (!localStream) return;
    facingMode = facingMode === 'user' ? 'environment' : 'user';
    try {
      const next = await navigator.mediaDevices.getUserMedia({ video: { facingMode }, audio: false });
      const newTrack = next.getVideoTracks()[0];
      const oldTrack = localStream.getVideoTracks()[0];
      if (oldTrack) { localStream.removeTrack(oldTrack); oldTrack.stop(); }
      localStream.addTrack(newTrack);
      localVideo.srcObject = localStream;
      if (peerConnection) {
        const sender = peerConnection.getSenders().find((s) => s.track && s.track.kind === 'video');
        if (sender) await sender.replaceTrack(newTrack);
      }
      showToast(facingMode === 'user' ? 'Front camera' : 'Back camera');
    } catch {
      showToast('No second camera found');
    }
  });

  micBtn.addEventListener('click', () => {
    if (!localStream) return showToast('No mic active');
    micEnabled = !micEnabled;
    localStream.getAudioTracks().forEach((t) => { t.enabled = micEnabled; });
    micBtn.classList.toggle('is-off', !micEnabled);
    micLabel.textContent = micEnabled ? 'Mic' : 'Muted';
  });

  camBtn.addEventListener('click', () => {
    if (!localStream) return showToast('No camera active');
    camEnabled = !camEnabled;
    localStream.getVideoTracks().forEach((t) => { t.enabled = camEnabled; });
    camBtn.classList.toggle('is-off', !camEnabled);
    camLabel.textContent = camEnabled ? 'Cam' : 'Off';
    camOffOverlay.hidden = camEnabled;
  });

  // ---------- WebRTC ----------
  const closePC = () => {
    if (peerConnection) {
      try { peerConnection.close(); } catch {}
      peerConnection = null;
    }
    remoteVideo.srcObject = null;
  };

  const createPC = (roomId) => {
    closePC();
    const pc = new RTCPeerConnection(ICE_CONFIG);
    if (localStream) {
      localStream.getTracks().forEach((track) => pc.addTrack(track, localStream));
    }
    pc.ontrack = (e) => {
      if (e.streams && e.streams[0]) {
        remoteVideo.srcObject = e.streams[0];
        stageOverlay.hidden = true;
      }
    };
    pc.onicecandidate = (e) => {
      if (e.candidate && currentUser && currentRoomId === roomId) {
        apiPost('/api/signal', { userId: currentUser.id, type: 'ice-candidate', data: e.candidate }).catch(() => {});
      }
    };
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'connected') stageOverlay.hidden = true;
    };
    peerConnection = pc;
    return pc;
  };

  const clearDemoTimers = () => {
    if (demoPaywallTimer) { clearTimeout(demoPaywallTimer); demoPaywallTimer = null; }
    if (demoReactTimer) { clearTimeout(demoReactTimer); demoReactTimer = null; }
    isDemoCall = false;
    if (remoteVideo && !remoteVideo.srcObject) {
      remoteVideo.pause();
      remoteVideo.removeAttribute('src');
      remoteVideo.load();
    }
    remoteVideo.ontimeupdate = null;
    remoteVideo.onended = null;
    if (previewBar) previewBar.hidden = true;
    if (previewBarFill) previewBarFill.style.width = '0%';
  };

  const setIdleVideoUI = (title = 'Ready to call?') => {
    clearDemoTimers();
    currentRoomId = null;
    currentPartner = null;
    stopCallTimer();
    closePC();
    videoHud.hidden = true;
    reactionBar.hidden = true;
    stageOverlay.hidden = false;
    searchSpinner.hidden = true;
    if (demoCallAura) demoCallAura.hidden = true;
    stageTitle.textContent = title;
    stageSub.textContent = 'Tap Start Call to meet someone live.';
    matchBtnLabel.textContent = 'Start Call';
    stopBtn.disabled = true;
    openPartnerChatBtn.disabled = true;
  };

  const setSearchingVideoUI = () => {
    closePC();
    videoHud.hidden = true;
    reactionBar.hidden = true;
    stageOverlay.hidden = false;
    searchSpinner.hidden = false;
    if (demoCallAura) demoCallAura.hidden = true;
    stageTitle.textContent = 'Finding match...';
    stageSub.textContent = 'Stay here or jump to Chats while waiting.';
    matchBtnLabel.textContent = 'Searching...';
    stopBtn.disabled = false;
    openPartnerChatBtn.disabled = true;
  };

  // ---------- SSE Events ----------
  const connectEvents = (userId) => {
    if (eventSource) eventSource.close();
    eventSource = new EventSource(`/api/events?userId=${encodeURIComponent(userId)}`);

    eventSource.addEventListener('connected', (e) => {
      const data = JSON.parse(e.data);
      updateStatsDisplay(data.stats);
      onlineUsers = data.users || [];
      globalMessages = data.globalMessages || [];
      if (globalMessages.length > 0) {
        const last = globalMessages[globalMessages.length - 1];
        globalPreview.textContent = `${last.senderName}: ${last.text}`;
      }
      renderUsersList();
      renderThreadMessages();
    });

    eventSource.addEventListener('stats', (e) => {
      updateStatsDisplay(JSON.parse(e.data));
    });

    eventSource.addEventListener('users', (e) => {
      const data = JSON.parse(e.data);
      onlineUsers = data.users || [];
      renderUsersList();
    });

    eventSource.addEventListener('searching', () => setSearchingVideoUI());

    eventSource.addEventListener('demo-matched', async (e) => {
      const { partner, videoUrl, previewSeconds, stopBeforeEndSec, attempt, isVip } = JSON.parse(e.data);
      clearDemoTimers();
      isDemoCall = true;
      currentRoomId = null;
      currentPartner = partner;
      goToPage('video');
      await initLocalMedia();

      videoHud.hidden = false;
      reactionBar.hidden = false;
      partnerAvatar.textContent = partner.name[0].toUpperCase();
      partnerAvatar.className = `avatar-sm theme-${partner.theme || 'purple'}`;
      partnerName.textContent = `${partner.name}, ${partner.age}`;
      partnerMeta.textContent = partner.mood || 'Live Video';
      searchSpinner.hidden = true;
      if (demoCallAura) demoCallAura.hidden = true;
      matchBtnLabel.textContent = 'Next';
      stopBtn.disabled = false;
      openPartnerChatBtn.disabled = false;

      // Play real uploaded girl MP4 video inside remoteVideo stage
      if (videoUrl) {
        remoteVideo.srcObject = null;
        remoteVideo.src = videoUrl;
        remoteVideo.muted = false;
        remoteVideo.playsInline = true;
        remoteVideo.loop = Boolean(isVip);
        stageOverlay.hidden = true;

        const maxPreview = Number(previewSeconds || 0);
        const stopMargin = Number(stopBeforeEndSec || 2);
        let stoppedEarly = false;

        const stopDemoVideo = () => {
          if (stoppedEarly || !isDemoCall) return;
          stoppedEarly = true;
          remoteVideo.pause();
          const msg = attempt === 1
            ? 'Free preview ended • Tap Start Call for Next Girl'
            : 'Call ended • Tap Start Call to continue';
          setIdleVideoUI(msg);
          showToast('Tap Start Call to match again!');
        };

        if (!isVip && maxPreview > 0) {
          if (previewBar) previewBar.hidden = false;
          if (previewBarFill) previewBarFill.style.width = '0%';
          remoteVideo.ontimeupdate = () => {
            const dur = remoteVideo.duration;
            const cur = remoteVideo.currentTime;
            const stopAt = Number.isFinite(dur) && dur > 3
              ? Math.min(maxPreview, Math.max(2, dur - stopMargin))
              : maxPreview;
            if (previewBarFill) {
              const pct = Math.min(100, Math.max(0, (cur / stopAt) * 100));
              previewBarFill.style.width = `${pct}%`;
            }
            if (cur >= stopAt) {
              stopDemoVideo();
            }
          };
          remoteVideo.onended = stopDemoVideo;
          // Backup safety timer in case metadata takes a moment
          demoPaywallTimer = setTimeout(stopDemoVideo, (maxPreview + 2) * 1000);
        }

        remoteVideo.play().catch(() => {
          // If browser blocks unmuted autoplay, retry muted smoothly
          remoteVideo.muted = true;
          remoteVideo.play().catch(() => {});
        });
      }

      startCallTimer();
      playChime(780, 0.18);
      showToast(`${partner.name} joined live!`);

      demoReactTimer = setTimeout(() => {
        if (!isDemoCall) return;
        spawnFloatingEmoji('❤️');
      }, 1800);
    });

    eventSource.addEventListener('call-limit-reached', (e) => {
      const { message } = JSON.parse(e.data);
      clearDemoTimers();
      setIdleVideoUI('Free Limit Completed');
      stageSub.textContent = 'Upgrade to VIP via Easypaisa to unlock unlimited girls video calls.';
      openPaymentModal(message || 'Free girls video limit completed! Pay via Easypaisa & upload your screenshot.');
    });

    eventSource.addEventListener('boy-fallback-matched', async (e) => {
      const { partner, notice } = JSON.parse(e.data);
      clearDemoTimers();
      isDemoCall = true;
      currentRoomId = null;
      currentPartner = partner;
      goToPage('video');
      await initLocalMedia();

      videoHud.hidden = false;
      reactionBar.hidden = false;
      partnerAvatar.textContent = partner.name[0].toUpperCase();
      partnerAvatar.className = `avatar-sm theme-${partner.theme || 'cyan'}`;
      partnerName.textContent = `${partner.name}, ${partner.age}`;
      partnerMeta.textContent = 'Boy Online • Free Tier';
      searchSpinner.hidden = true;
      if (demoCallAura && demoCallAvatar) {
        demoCallAvatar.textContent = partner.name[0].toUpperCase();
        demoCallAvatar.className = `demo-call-avatar theme-${partner.theme || 'cyan'}`;
        demoCallAura.hidden = false;
      }
      stageOverlay.hidden = false;
      stageTitle.textContent = `${partner.name} (Boy) Online`;
      stageSub.textContent = notice || 'Free girls limit over • Unlock VIP for girls video calls.';
      matchBtnLabel.textContent = 'Unlock Girls';
      stopBtn.disabled = false;
      openPartnerChatBtn.disabled = true;
      startCallTimer();
      showToast('Free girls limit used — showing boys online.');
    });

    eventSource.addEventListener('matched', async (e) => {
      clearDemoTimers();
      const { roomId, initiator, partner } = JSON.parse(e.data);
      currentRoomId = roomId;
      currentPartner = partner;
      goToPage('video');

      videoHud.hidden = false;
      reactionBar.hidden = false;
      partnerAvatar.textContent = partner.name[0].toUpperCase();
      partnerAvatar.className = `avatar-sm theme-${partner.theme || 'purple'}`;
      partnerName.textContent = `${partner.name}, ${partner.age}`;
      partnerMeta.textContent = partner.mood || partner.gender;
      searchSpinner.hidden = true;
      stageTitle.textContent = `Connected to ${partner.name}`;
      stageSub.textContent = 'Starting video stream...';
      matchBtnLabel.textContent = 'Next';
      stopBtn.disabled = false;
      openPartnerChatBtn.disabled = false;
      startCallTimer();
      playChime(740, 0.16);
      showToast(`Matched with ${partner.name}!`);

      await initLocalMedia();
      const pc = createPC(roomId);
      if (initiator) {
        try {
          const offer = await pc.createOffer({ offerToReceiveAudio: true, offerToReceiveVideo: true });
          await pc.setLocalDescription(offer);
          await apiPost('/api/signal', { userId: currentUser.id, type: 'offer', data: offer });
        } catch {}
      }
    });

    eventSource.addEventListener('signal', async (e) => {
      const { roomId, type, data } = JSON.parse(e.data);
      if (roomId !== currentRoomId) return;
      if (!peerConnection) createPC(roomId);
      try {
        if (type === 'offer') {
          await peerConnection.setRemoteDescription(new RTCSessionDescription(data));
          const answer = await peerConnection.createAnswer();
          await peerConnection.setLocalDescription(answer);
          await apiPost('/api/signal', { userId: currentUser.id, type: 'answer', data: answer });
        } else if (type === 'answer') {
          await peerConnection.setRemoteDescription(new RTCSessionDescription(data));
        } else if (type === 'ice-candidate' && data) {
          await peerConnection.addIceCandidate(new RTCIceCandidate(data));
        }
      } catch {}
    });

    eventSource.addEventListener('partner-left', (e) => {
      const { reason } = JSON.parse(e.data);
      showToast(reason || 'Partner left');
      setIdleVideoUI('Call ended');
    });

    eventSource.addEventListener('incoming-call', (e) => {
      const { from } = JSON.parse(e.data);
      incomingCaller = from;
      callerAvatar.textContent = from.name[0].toUpperCase();
      callerTitle.textContent = `${from.name}, ${from.age}`;
      callerSub.textContent = 'Incoming video call...';
      incomingCallModal.hidden = false;
      playChime(880, 0.22);
    });

    eventSource.addEventListener('reaction', (e) => {
      const { emoji } = JSON.parse(e.data);
      spawnFloatingEmoji(emoji || '❤️');
    });

    eventSource.addEventListener('call-declined', (e) => {
      const { from } = JSON.parse(e.data);
      showToast(`${from.name} declined the call.`);
    });

    eventSource.addEventListener('global-message', (e) => {
      const msg = JSON.parse(e.data);
      globalMessages.push(msg);
      if (globalMessages.length > 100) globalMessages.shift();
      globalPreview.textContent = `${msg.senderName}: ${msg.text}`;

      const viewingGlobal = activePage === 'chats' && activeConvId === 'global';
      if (viewingGlobal) {
        appendMsgNode(msg);
      } else if (msg.senderId !== currentUser?.id) {
        unreadCounts.set('global', (unreadCounts.get('global') || 0) + 1);
        updateUnreadBadges();
      }
    });

    eventSource.addEventListener('dm-message', (e) => {
      const { peerId, message } = JSON.parse(e.data);
      if (!dmCache.has(peerId)) dmCache.set(peerId, []);
      dmCache.get(peerId).push(message);
      lastPreviews.set(peerId, `${message.senderId === currentUser?.id ? 'You: ' : ''}${message.text}`);

      const viewingThisDm = activePage === 'chats' && activeConvId === peerId;
      if (viewingThisDm) {
        appendMsgNode(message);
        if (message.senderId !== currentUser?.id) {
          apiPost('/api/dm/read', { userId: currentUser.id, peerId }).catch(() => {});
        }
      } else if (message.senderId !== currentUser?.id) {
        unreadCounts.set(peerId, (unreadCounts.get(peerId) || 0) + 1);
        updateUnreadBadges();
        playChime(660, 0.14);
        showDmNotification(peerId, message);
      }
      renderUsersList();
    });

    eventSource.addEventListener('vip-updated', (e) => {
      const { isVip, paymentStatus, freeRepliesUsed } = JSON.parse(e.data);
      if (!currentUser) return;
      currentUser.isVip = Boolean(isVip);
      currentUser.paymentStatus = paymentStatus || 'none';
      currentUser.freeRepliesUsed = freeRepliesUsed ?? currentUser.freeRepliesUsed;
      syncProfileUI();
      if (currentUser.isVip) {
        paymentModal.hidden = true;
        playChime(980, 0.25);
        showToast('🎉 VIP Approved! Unlimited chat unlocked.');
      } else if (paymentStatus === 'rejected') {
        showToast('Payment rejected. Please re-submit a valid screenshot.');
      }
    });

    eventSource.addEventListener('dm-read', (e) => {
      const { peerId } = JSON.parse(e.data);
      const thread = dmCache.get(peerId);
      if (thread) {
        thread.forEach((m) => { if (m.senderId === currentUser?.id) m.read = true; });
      }
      if (activePage === 'chats' && activeConvId === peerId) {
        threadMessages.querySelectorAll('.msg__tick').forEach((el) => {
          el.textContent = '✓✓';
          el.classList.add('is-read');
        });
      }
    });

    eventSource.addEventListener('dm-typing', (e) => {
      const { peerId, name, typing } = JSON.parse(e.data);
      if (activePage === 'chats' && activeConvId === peerId && typing) {
        typingIndicator.textContent = `${name} is typing...`;
        typingIndicator.hidden = false;
      } else {
        typingIndicator.hidden = true;
      }
    });
  };

  // ---------- Incoming Call Actions ----------
  acceptCallBtn.addEventListener('click', async () => {
    if (!incomingCaller || !currentUser) return;
    incomingCallModal.hidden = true;
    await initLocalMedia();
    try {
      await apiPost('/api/call/respond', { userId: currentUser.id, callerId: incomingCaller.id, accept: true });
    } catch (err) {
      showToast(err.message);
    }
    incomingCaller = null;
  });

  declineCallBtn.addEventListener('click', async () => {
    if (!incomingCaller || !currentUser) return;
    incomingCallModal.hidden = true;
    try {
      await apiPost('/api/call/respond', { userId: currentUser.id, callerId: incomingCaller.id, accept: false });
    } catch {}
    incomingCaller = null;
  });

  // ---------- Sync Profile UI ----------
  const syncProfileUI = () => {
    if (!currentUser) return;
    selectedTheme = currentUser.theme || 'purple';
    profileAvatar.textContent = currentUser.name[0].toUpperCase();
    profileAvatar.className = `profile-avatar theme-${selectedTheme}`;
    profileName.textContent = currentUser.name;
    profileSub.textContent = `Age ${currentUser.age} • ${currentUser.mood || currentUser.gender}`;
    if (vipBadge) {
      if (currentUser.isVip) {
        vipBadge.textContent = 'VIP Active';
        vipBadge.className = 'vip-badge is-vip';
        if (openVipFromProfileBtn) openVipFromProfileBtn.hidden = true;
      } else if (currentUser.paymentStatus === 'pending') {
        vipBadge.textContent = 'Pending Approval';
        vipBadge.className = 'vip-badge is-pending';
        if (openVipFromProfileBtn) openVipFromProfileBtn.hidden = false;
      } else {
        vipBadge.textContent = 'Free Plan (1 Reply)';
        vipBadge.className = 'vip-badge';
        if (openVipFromProfileBtn) openVipFromProfileBtn.hidden = false;
      }
    }
    editNameInput.value = currentUser.name;
    editLookingForSelect.value = currentUser.lookingFor;
    if (editMoodSelect) editMoodSelect.value = currentUser.mood || 'Down to Chat';
    themePicker?.querySelectorAll('.theme-dot').forEach((d) => {
      d.classList.toggle('is-active', d.dataset.theme === selectedTheme);
    });
  };

  themePicker?.querySelectorAll('.theme-dot').forEach((dot) => {
    dot.addEventListener('click', () => {
      selectedTheme = dot.dataset.theme || 'purple';
      themePicker.querySelectorAll('.theme-dot').forEach((d) => {
        d.classList.toggle('is-active', d === dot);
      });
      profileAvatar.className = `profile-avatar theme-${selectedTheme}`;
    });
  });

  // ---------- Join Form ----------
  joinForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    joinError.hidden = true;

    const name = nameInput.value.trim();
    const age = Number(ageInput.value);
    const gender = genderSelect.value;
    const lookingFor = lookingForSelect.value;

    if (name.length < 2) {
      joinError.textContent = 'Enter a nickname (at least 2 letters).';
      joinError.hidden = false;
      return;
    }
    if (!Number.isInteger(age) || age < 18 || age > 99) {
      joinError.textContent = 'Age must be between 18 and 99.';
      joinError.hidden = false;
      return;
    }
    if (!confirmAdult.checked) {
      joinError.textContent = 'Please confirm you are 18+.';
      joinError.hidden = false;
      return;
    }

    try {
      const data = await apiPost('/api/join', { name, age, gender, lookingFor });
      currentUser = data.user;
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ name, age, gender, lookingFor }));
      syncProfileUI();
      gateScreen.hidden = true;
      appShell.hidden = false;
      goToPage('video');
      connectEvents(currentUser.id);
      initLocalMedia();
    } catch (err) {
      joinError.textContent = err.message;
      joinError.hidden = false;
    }
  });

  // ---------- Video Call Controls ----------
  matchBtn.addEventListener('click', async () => {
    if (!currentUser) return;
    await initLocalMedia();
    try {
      const data = await apiPost('/api/match', {
        userId: currentUser.id,
        lookingFor: currentUser.lookingFor,
      });
      if (data.status === 'searching') setSearchingVideoUI();
    } catch (err) {
      showToast(err.message);
    }
  });

  openPartnerChatBtn.addEventListener('click', () => {
    if (!currentPartner) return;
    goToPage('chats');
    openConversation(currentPartner.id);
  });

  stopBtn.addEventListener('click', async () => {
    if (!currentUser) return;
    try { await apiPost('/api/leave', { userId: currentUser.id }); } catch {}
    setIdleVideoUI();
  });

  // ---------- Profile Save & Logout ----------
  profileForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!currentUser) return;
    try {
      const data = await apiPost('/api/profile/update', {
        userId: currentUser.id,
        name: editNameInput.value.trim(),
        lookingFor: editLookingForSelect.value,
        mood: editMoodSelect?.value || 'Down to Chat',
        theme: selectedTheme,
      });
      currentUser = data.user;
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        name: currentUser.name,
        age: currentUser.age,
        gender: currentUser.gender,
        lookingFor: currentUser.lookingFor,
        mood: currentUser.mood,
        theme: currentUser.theme,
      }));
      syncProfileUI();
      showToast('Profile saved');
    } catch (err) {
      showToast(err.message);
    }
  });

  if (soundToggle) {
    soundToggle.checked = soundEnabled;
    soundToggle.addEventListener('change', () => {
      soundEnabled = soundToggle.checked;
      localStorage.setItem('nocturne_sound', soundEnabled ? '1' : '0');
    });
  }

  copyInviteBtn?.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      showToast('Invite link copied!');
    } catch {
      showToast(window.location.href);
    }
  });

  // Easypaisa payment modal handlers
  openVipFromProfileBtn?.addEventListener('click', () => openPaymentModal());
  closePayModalBtn?.addEventListener('click', () => { paymentModal.hidden = true; });
  paymentModal?.addEventListener('click', (e) => {
    if (e.target === paymentModal) paymentModal.hidden = true;
  });
  copyEpBtn?.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText('03171121740');
      showToast('Easypaisa number copied!');
    } catch {
      showToast('03171121740');
    }
  });

  payScreenshotInput?.addEventListener('change', () => {
    const file = payScreenshotInput.files?.[0];
    if (!file) {
      selectedScreenshotData = '';
      payPreviewImg.hidden = true;
      return;
    }
    if (file.size > 6 * 1024 * 1024) {
      payError.textContent = 'Screenshot must be smaller than 6MB.';
      payError.hidden = false;
      payScreenshotInput.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      selectedScreenshotData = String(reader.result || '');
      payPreviewImg.src = selectedScreenshotData;
      payPreviewImg.hidden = false;
      payError.hidden = true;
    };
    reader.readAsDataURL(file);
  });

  paymentForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!currentUser) return;
    payError.hidden = true;
    const senderNumber = paySenderInput.value.trim();
    const trxId = payTrxInput.value.trim();
    const plan = paymentForm.querySelector('input[name="plan"]:checked')?.value || 'monthly';

    if (!selectedScreenshotData) {
      payError.textContent = 'Please upload your Easypaisa payment screenshot.';
      payError.hidden = false;
      return;
    }

    submitPayBtn.disabled = true;
    submitPayBtn.textContent = 'Submitting...';
    try {
      await apiPost('/api/payments/submit', {
        userId: currentUser.id,
        senderNumber,
        trxId,
        plan,
        screenshot: selectedScreenshotData,
      });
      currentUser.paymentStatus = 'pending';
      syncProfileUI();
      paymentForm.reset();
      selectedScreenshotData = '';
      payPreviewImg.hidden = true;
      paymentModal.hidden = true;
      showToast('Screenshot submitted! Waiting for admin approval.');
    } catch (err) {
      payError.textContent = err.message;
      payError.hidden = false;
    } finally {
      submitPayBtn.disabled = false;
      submitPayBtn.textContent = 'Submit Payment Proof';
    }
  });

  logoutBtn.addEventListener('click', async () => {
    localStorage.removeItem(STORAGE_KEY);
    if (currentUser) {
      try { await apiPost('/api/leave', { userId: currentUser.id }); } catch {}
    }
    if (eventSource) { eventSource.close(); eventSource = null; }
    stopCallTimer();
    closePC();
    if (localStream) { localStream.getTracks().forEach((t) => t.stop()); localStream = null; }
    currentUser = null;
    unreadCounts.clear();
    dmCache.clear();
    lastPreviews.clear();
    updateUnreadBadges();
    appShell.hidden = true;
    gateScreen.hidden = false;
    setIdleVideoUI();
  });

  // Auto-restore saved session on refresh
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    if (saved && saved.name && Number(saved.age) >= 18) {
      apiPost('/api/join', saved).then((data) => {
        currentUser = data.user;
        syncProfileUI();
        gateScreen.hidden = true;
        appShell.hidden = false;
        goToPage('video');
        connectEvents(currentUser.id);
        initLocalMedia();
      }).catch(() => {
        localStorage.removeItem(STORAGE_KEY);
      });
    }
  } catch {}
})();
