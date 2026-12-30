const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const os = require('os');
const telegram = require('./lib/telegram');

// Load .env without external packages (does not override existing env vars)
const envPath = path.join(__dirname, '.env');
if (fs.existsSync(envPath)) {
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (process.env[key] === undefined) process.env[key] = val;
  }
}

const PORT = Number(process.env.PORT) || 8080;
const ADMIN_PASS = process.env.ADMIN_PASS || 'admin123';
const PUBLIC_DIR = path.join(__dirname, 'public');
const IS_VERCEL = Boolean(process.env.VERCEL);
const BASE_WRITABLE_DIR = IS_VERCEL ? '/tmp' : __dirname;
const DATA_DIR = path.join(BASE_WRITABLE_DIR, 'data');
const UPLOADS_DIR = path.join(BASE_WRITABLE_DIR, 'uploads');
const PAYMENTS_FILE = path.join(DATA_DIR, 'payments.json');

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

const VIDEOS_DIR = path.join(PUBLIC_DIR, 'videos');
function loadDemoVideos() {
  try {
    if (!fs.existsSync(VIDEOS_DIR)) return [];
    return fs.readdirSync(VIDEOS_DIR)
      .filter((f) => f.toLowerCase().endsWith('.mp4'))
      .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
      .map((f) => `/videos/${f}`);
  } catch {
    return [];
  }
}

function pickNextVideo(user) {
  const videos = loadDemoVideos();
  if (!videos.length) return null;
  if (!Array.isArray(user.usedVideos)) user.usedVideos = [];
  const unused = videos.filter((v) => !user.usedVideos.includes(v));
  const pool = unused.length > 0 ? unused : videos;
  const chosen = pool[Math.floor(Math.random() * pool.length)];
  user.usedVideos.push(chosen);
  if (user.usedVideos.length >= videos.length) user.usedVideos = [chosen];
  return chosen;
}

// Demo profiles for client showcase (replace/disable in production)
const DEMO_PROFILES = [
  {
    id: 'demo-ayesha', name: 'Ayesha', age: 22, gender: 'woman', lookingFor: 'man',
    mood: 'Video Ready', theme: 'purple', busy: false, isDemo: true,
    openers: ['Assalam o Alaikum 😊 free ho abhi? Koi acha banda mil hi nahi raha baat karne ko.'],
    followUps: [
      'Acha laga aapne reply kiya ✨ aap ki vibe kaafi cute hai... private chat pe aao?',
      'Itni jaldi chup ho gaye? 😉 VIP unlock karo phir khul kar baatein karte hain.',
    ],
  },
  {
    id: 'demo-hira', name: 'Hira', age: 24, gender: 'woman', lookingFor: 'man',
    mood: 'Night Owl', theme: 'rose', busy: false, isDemo: true,
    openers: ['Raat ko neend nahi aa rahi 🌙 batao kya scene hai aapka?'],
    followUps: [
      'Ooh interesting 😊 mujhe late-night talks bohat pasand hain! VIP pe milein?',
      'Aray ruk jao 😉 aage ki baat sirf VIP room mein hogi.',
    ],
  },
  {
    id: 'demo-zara', name: 'Zara', age: 21, gender: 'woman', lookingFor: 'man',
    mood: 'Down to Chat', theme: 'cyan', busy: false, isDemo: true,
    openers: ['Heyy stranger 👋 shy ho ya full filmy?'],
    followUps: [
      'Haha smart answer! 😄 chalo video call ka plan banate hain, VIP active kar lo.',
    ],
  },
  {
    id: 'demo-sana', name: 'Sana', age: 23, gender: 'woman', lookingFor: 'man',
    mood: 'Just Vibing', theme: 'emerald', busy: false, isDemo: true,
    openers: ['Suno... truth ya dare? Himmat hai to reply karo 😌'],
    followUps: [
      'Wah bold ho! 🔥 VIP unlock karo phir mera asli sawal sunna.',
    ],
  },
  {
    id: 'demo-mahnoor', name: 'Mahnoor', age: 22, gender: 'woman', lookingFor: 'man',
    mood: 'Video Ready', theme: 'rose', busy: false, isDemo: true,
    openers: ['Koi pyari si baat sunao na... aaj mood bohat romantic sa hai ✨'],
    followUps: [
      'Haaye kitna sweet bola hai 😊 dil khush ho gaya! Chalein VIP chat pe?',
    ],
  },
  {
    id: 'demo-kinza', name: 'Kinza', age: 25, gender: 'woman', lookingFor: 'man',
    mood: 'Night Owl', theme: 'purple', busy: false, isDemo: true,
    openers: ['Chai lover ho ya coffee? Jaldi jawab do, judge karna hai 😉'],
    followUps: [
      'Oho same choice! Lagta hai hamari tuning achi banegi ❤️ VIP open karo na.',
    ],
  },
  {
    id: 'demo-laiba', name: 'Laiba', age: 20, gender: 'woman', lookingFor: 'man',
    mood: 'Down to Chat', theme: 'cyan', busy: false, isDemo: true,
    openers: ['Hi ji 🌸 main abhi nayi aayi hoon... thodi help kar doge?'],
    followUps: [
      'Aww thank you! Aap bohat nice ho 😊 private chat continue karne ke liye VIP le lo.',
    ],
  },
  {
    id: 'demo-iqra', name: 'Iqra', age: 23, gender: 'woman', lookingFor: 'man',
    mood: 'Just Vibing', theme: 'emerald', busy: false, isDemo: true,
    openers: ['Bore ho rahi hoon... koi song suggest karo ya khud baat karo 🎵'],
    followUps: [
      'Uff zabardast taste hai aapka! 🔥 ab VIP pe video call pe baat karein?',
    ],
  },
  {
    id: 'demo-amna', name: 'Amna', age: 24, gender: 'woman', lookingFor: 'man',
    mood: 'Video Ready', theme: 'purple', busy: false, isDemo: true,
    openers: ['Ek compliment dene ka mood hai... par pehle hi bol do kaise ho? 😊'],
    followUps: [
      'Itne pyare ho to smile kyun nahi ki? 😉 VIP unlock karo, aur baatein baqi hain.',
    ],
  },
  {
    id: 'demo-mehak', name: 'Mehak', age: 21, gender: 'woman', lookingFor: 'man',
    mood: 'Night Owl', theme: 'rose', busy: false, isDemo: true,
    openers: ['Agar abhi 1 wish maangne ko mile to kya maango ge? ✨'],
    followUps: [
      'Acha ji, itni achi wish! 🥰 chalo VIP pe milte hain phir detail mein sunungi.',
    ],
  },
];

// Additional background demo users for Global Lounge (total 22 online!)
const LOUNGE_USERS = [
  { id: 'lounge-hamza', name: 'Hamza', age: 24, gender: 'man', mood: 'Night Owl', theme: 'cyan' },
  { id: 'lounge-bilal', name: 'Bilal', age: 26, gender: 'man', mood: 'Down to Chat', theme: 'emerald' },
  { id: 'lounge-usman', name: 'Usman', age: 23, gender: 'man', mood: 'Just Vibing', theme: 'purple' },
  { id: 'lounge-daniyal', name: 'Daniyal', age: 25, gender: 'man', mood: 'Video Ready', theme: 'rose' },
  { id: 'lounge-saad', name: 'Saad', age: 22, gender: 'man', mood: 'Night Owl', theme: 'cyan' },
  { id: 'lounge-zain', name: 'Zain', age: 27, gender: 'man', mood: 'Down to Chat', theme: 'purple' },
  { id: 'lounge-omar', name: 'Omar', age: 24, gender: 'man', mood: 'Just Vibing', theme: 'emerald' },
  { id: 'lounge-fahad', name: 'Fahad', age: 25, gender: 'man', mood: 'Video Ready', theme: 'rose' },
  { id: 'lounge-arslan', name: 'Arslan', age: 23, gender: 'man', mood: 'Night Owl', theme: 'cyan' },
  { id: 'lounge-raza', name: 'Raza', age: 26, gender: 'man', mood: 'Down to Chat', theme: 'purple' },
  { id: 'lounge-noor', name: 'Noor', age: 22, gender: 'woman', mood: 'Just Vibing', theme: 'rose' },
  { id: 'lounge-alishba', name: 'Alishba', age: 21, gender: 'woman', mood: 'Down to Chat', theme: 'emerald' },
];

const LOUNGE_CHAT_LINES = [
  'Koi online hai Karachi se? 👋',
  'Yaar aaj mausam bohat acha hai, chai ban rahi hai ☕',
  'Assalam o Alaikum sabko! Kya scene hai?',
  'Koi acha Urdu gana suggest karo 🎵',
  'Lahore walay kidhar hain? 😊',
  'Raat ke 11 baj gaye aur neend door door tak nahi 🌙',
  'Aaj to Global Lounge full active hai 🔥',
  'Truth or dare khelna hai kisi ne?',
  'Sab khush raho yaaron! Nice vibe here ✨',
  'Islamabad ka mausam kaisa hai aaj?',
  'Koi movie batao thriller type 🎬',
  'Chai > Coffee, agree ya disagree? 😄',
  'Hahaha bilkul sahi kaha aapne!',
  'Mujhe to late-night drives pasand hain 🚗',
  'Koi video call pe free hai kya? 👋',
  'Naye log aa rahe hain, welcome sabko 🌸',
  'Cricket match dekha kisi ne?',
  'Itni achi vibe hai aaj yahan 💜',
];

// Load persisted payment requests from disk
let payments = [];
try {
  if (fs.existsSync(PAYMENTS_FILE)) {
    payments = JSON.parse(fs.readFileSync(PAYMENTS_FILE, 'utf8'));
    if (!Array.isArray(payments)) payments = [];
  }
} catch {
  payments = [];
}
const savePayments = () => {
  try {
    fs.writeFileSync(PAYMENTS_FILE, JSON.stringify(payments, null, 2), 'utf8');
  } catch (err) {
    console.error('Failed saving payments:', err);
  }
};

// In-memory state
const users = new Map();       // userId -> { id, name, age, gender, lookingFor, mood, theme, isVip, paymentStatus, demoMsgCount, res, roomId, queued }
const rooms = new Map();       // roomId -> { id, users: [idA, idB], createdAt, messages: [] }
const queue = [];              // userIds waiting for random match
const globalMessages = [];     // recent global lounge messages (max 100)
const dms = new Map();         // "idA:idB" -> messages[]

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.mp4': 'video/mp4',
  '.ico': 'image/x-icon',
};

function sendJson(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify(data));
}

function readJsonBody(req, maxBytes = 8 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > maxBytes) {
        reject(new Error('Payload too large'));
        req.destroy();
      }
    });
    req.on('end', () => {
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error('Invalid JSON'));
      }
    });
    req.on('error', reject);
  });
}

function pairKey(a, b) {
  return [a, b].sort().join(':');
}

function emitToUser(userId, event, payload) {
  const user = users.get(userId);
  if (!user || !user.res) return;
  try {
    user.res.write(`event: ${event}\n`);
    user.res.write(`data: ${JSON.stringify(payload)}\n\n`);
  } catch {
    // Cleanup runs on stream close
  }
}

function broadcastAll(event, payload) {
  for (const userId of users.keys()) {
    emitToUser(userId, event, payload);
  }
}

function publicProfile(user) {
  return {
    id: user.id,
    name: user.name,
    age: user.age,
    gender: user.gender,
    lookingFor: user.lookingFor,
    mood: user.mood || 'Down to Chat',
    theme: user.theme || 'purple',
    busy: Boolean(user.roomId),
    isDemo: Boolean(user.isDemo),
    isVip: Boolean(user.isVip),
    paymentStatus: user.paymentStatus || 'none',
    freeRepliesUsed: Number(user.demoMsgCount || 0),
  };
}

function listOnlineUsers() {
  const real = Array.from(users.values()).map(publicProfile);
  const demos = DEMO_PROFILES.map((d) => ({
    id: d.id,
    name: d.name,
    age: d.age,
    gender: d.gender,
    lookingFor: d.lookingFor,
    mood: d.mood,
    theme: d.theme,
    busy: false,
    isDemo: true,
    isVip: true,
  }));
  const lounge = LOUNGE_USERS.map((u) => ({
    id: u.id,
    name: u.name,
    age: u.age,
    gender: u.gender,
    lookingFor: 'everyone',
    mood: u.mood,
    theme: u.theme,
    busy: false,
    isDemo: true,
    isLoungeOnly: true,
  }));
  return [...demos, ...real, ...lounge];
}

function findDemoProfile(id) {
  return DEMO_PROFILES.find((d) => d.id === id) || null;
}

function getDemoReplyText(demo, index) {
  const list = demo.followUps || [];
  return list[index % list.length] || 'Hey! VIP unlock karo taake hum private chat continue kar sakein.';
}

function sendDemoMessage(targetUserId, demo, text) {
  if (!users.has(targetUserId)) return;
  const key = pairKey(targetUserId, demo.id);
  if (!dms.has(key)) dms.set(key, []);
  const thread = dms.get(key);
  const msg = {
    id: crypto.randomUUID(),
    senderId: demo.id,
    senderName: demo.name,
    senderAge: demo.age,
    senderTheme: demo.theme || 'purple',
    recipientId: targetUserId,
    text,
    read: false,
    timestamp: Date.now(),
  };
  thread.push(msg);
  if (thread.length > 200) thread.shift();
  emitToUser(targetUserId, 'dm-message', { peerId: demo.id, message: msg });
}

function scheduleDemoOpeners(userId) {
  // Pick 3 random demo girls to send natural staggered openers
  const shuffled = [...DEMO_PROFILES].sort(() => Math.random() - 0.5).slice(0, 3);
  shuffled.forEach((demo, idx) => {
    setTimeout(() => {
      if (!users.has(userId)) return;
      sendDemoMessage(userId, demo, demo.openers[0]);
    }, 1500 + idx * 3800);
  });
}

// Seed initial Global Lounge messages so it looks lively immediately
const allLoungeSpeakers = [...DEMO_PROFILES, ...LOUNGE_USERS];
for (let i = 0; i < 8; i += 1) {
  const sp = allLoungeSpeakers[i % allLoungeSpeakers.length];
  globalMessages.push({
    id: crypto.randomUUID(),
    senderId: sp.id,
    senderName: sp.name,
    senderAge: sp.age,
    text: LOUNGE_CHAT_LINES[i % LOUNGE_CHAT_LINES.length],
    timestamp: Date.now() - (8 - i) * 45000,
  });
}

// Keep Global Lounge gently active with realistic random chat
function postRandomLoungeMessage() {
  const speaker = allLoungeSpeakers[Math.floor(Math.random() * allLoungeSpeakers.length)];
  const line = LOUNGE_CHAT_LINES[Math.floor(Math.random() * LOUNGE_CHAT_LINES.length)];
  const msg = {
    id: crypto.randomUUID(),
    senderId: speaker.id,
    senderName: speaker.name,
    senderAge: speaker.age,
    text: line,
    timestamp: Date.now(),
  };
  globalMessages.push(msg);
  if (globalMessages.length > 100) globalMessages.shift();
  if (users.size > 0) broadcastAll('global-message', msg);
  const nextDelay = 6000 + Math.floor(Math.random() * 7000);
  setTimeout(postRandomLoungeMessage, nextDelay);
}
setTimeout(postRandomLoungeMessage, 5000);

// Demo display baseline so the client showcase shows 1,000+ online activity
const DEMO_ONLINE_BASE = 1248;
let onlineJitter = 0;
let activeCallsJitter = 318;

function getDisplayStats() {
  return {
    online: DEMO_ONLINE_BASE + onlineJitter + users.size,
    inQueue: queue.length + 14 + (Math.abs(onlineJitter) % 9),
    activeRooms: rooms.size + activeCallsJitter,
    pendingPayments: payments.filter((p) => p.status === 'pending').length,
  };
}

setInterval(() => {
  onlineJitter = Math.max(-24, Math.min(86, onlineJitter + Math.floor(Math.random() * 9) - 4));
  activeCallsJitter = Math.max(280, Math.min(410, activeCallsJitter + Math.floor(Math.random() * 7) - 3));
  if (users.size > 0) {
    broadcastAll('stats', getDisplayStats());
  }
}, 4500);

function broadcastPresence() {
  const stats = getDisplayStats();
  broadcastAll('stats', stats);
  broadcastAll('users', { users: listOnlineUsers() });
}

function removeFromQueue(userId) {
  const idx = queue.indexOf(userId);
  if (idx !== -1) queue.splice(idx, 1);
  const user = users.get(userId);
  if (user) user.queued = false;
}

function leaveRoom(userId, notifyPartner = true) {
  const user = users.get(userId);
  if (!user || !user.roomId) return;

  const roomId = user.roomId;
  const room = rooms.get(roomId);
  user.roomId = null;

  if (!room) return;

  const partnerId = room.users.find((id) => id !== userId);
  rooms.delete(roomId);

  if (partnerId) {
    const partner = users.get(partnerId);
    if (partner) {
      partner.roomId = null;
      if (notifyPartner) {
        emitToUser(partnerId, 'partner-left', {
          roomId,
          reason: `${user.name} left the call.`,
        });
      }
    }
  }
  broadcastPresence();
}

function startRoom(initiatorId, receiverId) {
  const initiator = users.get(initiatorId);
  const receiver = users.get(receiverId);
  if (!initiator || !receiver) return null;

  if (initiator.roomId) leaveRoom(initiatorId, true);
  if (receiver.roomId) leaveRoom(receiverId, true);
  removeFromQueue(initiatorId);
  removeFromQueue(receiverId);

  const roomId = crypto.randomUUID();
  rooms.set(roomId, {
    id: roomId,
    users: [initiatorId, receiverId],
    createdAt: Date.now(),
    messages: [],
  });

  initiator.roomId = roomId;
  receiver.roomId = roomId;

  emitToUser(initiatorId, 'matched', {
    roomId,
    initiator: true,
    partner: publicProfile(receiver),
  });
  emitToUser(receiverId, 'matched', {
    roomId,
    initiator: false,
    partner: publicProfile(initiator),
  });

  broadcastPresence();
  return roomId;
}

function isCompatible(a, b) {
  const aWantsB = a.lookingFor === 'everyone' || a.lookingFor === b.gender;
  const bWantsA = b.lookingFor === 'everyone' || b.lookingFor === a.gender;
  return aWantsB && bWantsA;
}

function tryMatchUsers(userId, allowAnyGender = false) {
  const user = users.get(userId);
  if (!user || user.roomId) return null;

  let matchIndex = -1;
  // Pass 1: preference-compatible real users
  for (let i = 0; i < queue.length; i += 1) {
    const candidateId = queue[i];
    if (candidateId === userId) continue;
    const candidate = users.get(candidateId);
    if (!candidate || candidate.roomId) {
      queue.splice(i, 1);
      i -= 1;
      continue;
    }
    if (isCompatible(user, candidate)) {
      matchIndex = i;
      break;
    }
  }

  // Pass 2: if free limit is reached (or open fallback), pair with ANY waiting real user
  if (matchIndex === -1 && allowAnyGender) {
    for (let i = 0; i < queue.length; i += 1) {
      const candidateId = queue[i];
      if (candidateId === userId) continue;
      const candidate = users.get(candidateId);
      if (!candidate || candidate.roomId) {
        queue.splice(i, 1);
        i -= 1;
        continue;
      }
      const candidateExhausted = !candidate.isVip && (candidate.callCount || 0) >= 3;
      if (candidateExhausted || allowAnyGender) {
        matchIndex = i;
        break;
      }
    }
  }

  if (matchIndex === -1) {
    if (!queue.includes(userId)) queue.push(userId);
    user.queued = true;
    emitToUser(userId, 'searching', { queueSize: queue.length });
    broadcastPresence();
    return null;
  }

  const partnerId = queue.splice(matchIndex, 1)[0];
  removeFromQueue(userId);
  return startRoom(partnerId, userId);
}

function sanitizeText(val, maxLen = 500) {
  return String(val ?? '').trim().slice(0, maxLen);
}

function sanitizeGender(val) {
  const v = String(val ?? '').toLowerCase();
  if (v === 'woman' || v === 'man' || v === 'other') return v;
  return 'other';
}

function sanitizeLookingFor(val) {
  const v = String(val ?? '').toLowerCase();
  if (v === 'woman' || v === 'man' || v === 'other' || v === 'everyone') return v;
  return 'everyone';
}

async function handleApi(req, res, url) {
  const pathname = url.pathname;

  // 1. SSE Event Stream
  if (req.method === 'GET' && pathname === '/api/events') {
    const userId = url.searchParams.get('userId');
    const user = userId ? users.get(userId) : null;
    if (!user) return sendJson(res, 404, { error: 'Session not found.' });

    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    });

    user.res = res;

    emitToUser(userId, 'connected', {
      user: publicProfile(user),
      stats: getDisplayStats(),
      users: listOnlineUsers(),
      globalMessages: globalMessages.slice(-50),
    });

    broadcastPresence();

    const heartbeat = setInterval(() => {
      if (!users.has(userId)) {
        clearInterval(heartbeat);
        return;
      }
      try { res.write(': ping\n\n'); } catch { clearInterval(heartbeat); }
    }, 20000);

    req.on('close', () => {
      clearInterval(heartbeat);
      const current = users.get(userId);
      if (current && current.res === res) {
        removeFromQueue(userId);
        leaveRoom(userId, true);
        users.delete(userId);
        broadcastPresence();
      }
    });
    return;
  }

  // 2. Join with 18+ Age Gate
  if (req.method === 'POST' && pathname === '/api/join') {
    let body;
    try { body = await readJsonBody(req); } catch { return sendJson(res, 400, { error: 'Invalid JSON.' }); }

    const name = sanitizeText(body.name, 24);
    const age = Number(body.age);
    const gender = sanitizeGender(body.gender);
    const lookingFor = sanitizeLookingFor(body.lookingFor);

    if (name.length < 2) return sendJson(res, 400, { error: 'Nickname must be at least 2 characters.' });
    if (!Number.isInteger(age) || age < 18 || age > 99) {
      return sendJson(res, 403, { error: 'You must be 18–99 years old to join.' });
    }

    const id = crypto.randomUUID();
    const mood = sanitizeText(body.mood, 24) || 'Down to Chat';
    const theme = ['purple', 'cyan', 'rose', 'emerald'].includes(body.theme) ? body.theme : 'purple';
    // Restore approved VIP status if a matching payment exists by name (for demo convenience)
    const existingApproved = payments.find(
      (p) => p.status === 'approved' && p.userName && p.userName.toLowerCase() === name.toLowerCase()
    );
    const existingPending = payments.find(
      (p) => p.status === 'pending' && p.userName && p.userName.toLowerCase() === name.toLowerCase()
    );
    const user = {
      id,
      name,
      age,
      gender,
      lookingFor,
      mood,
      theme,
      isVip: Boolean(existingApproved),
      paymentStatus: existingApproved ? 'approved' : (existingPending ? 'pending' : 'none'),
      demoMsgCount: 0,
      callCount: 0,
      usedVideos: [],
      res: null,
      roomId: null,
      queued: false,
    };
    users.set(id, user);
    scheduleDemoOpeners(id);

    // Send instant Telegram alert for new user signup (non-blocking)
    const clientIp = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '').split(',')[0].trim();
    telegram.sendNewUserNotification(user, clientIp)
      .then(() => console.log('Telegram new user alert sent:', user.name))
      .catch((err) => console.warn('Telegram new user alert failed:', err.message));

    return sendJson(res, 200, {
      user: publicProfile(user),
      stats: { online: users.size, inQueue: queue.length, activeRooms: rooms.size },
    });
  }

  // 3. Update Profile / Preference
  if (req.method === 'POST' && pathname === '/api/profile/update') {
    let body;
    try { body = await readJsonBody(req); } catch { return sendJson(res, 400, { error: 'Invalid JSON.' }); }
    const user = users.get(body.userId);
    if (!user) return sendJson(res, 404, { error: 'Session expired.' });

    if (body.name !== undefined) {
      const name = sanitizeText(body.name, 24);
      if (name.length >= 2) user.name = name;
    }
    if (body.lookingFor !== undefined) user.lookingFor = sanitizeLookingFor(body.lookingFor);
    if (body.gender !== undefined) user.gender = sanitizeGender(body.gender);
    if (body.mood !== undefined) user.mood = sanitizeText(body.mood, 24) || 'Down to Chat';
    if (body.theme !== undefined && ['purple', 'cyan', 'rose', 'emerald'].includes(body.theme)) {
      user.theme = body.theme;
    }

    broadcastPresence();
    return sendJson(res, 200, { user: publicProfile(user) });
  }

  // 3b. Live Reaction inside Video Call
  if (req.method === 'POST' && pathname === '/api/call/reaction') {
    let body;
    try { body = await readJsonBody(req); } catch { return sendJson(res, 400, { error: 'Invalid JSON.' }); }
    const user = users.get(body.userId);
    if (!user || !user.roomId) return sendJson(res, 404, { error: 'Not in a call.' });
    const room = rooms.get(user.roomId);
    if (!room) return sendJson(res, 404, { error: 'Room not found.' });
    const allowed = ['❤️', '🔥', '✨', '😍', '😂', '👏'];
    const emoji = allowed.includes(body.emoji) ? body.emoji : '❤️';
    for (const memberId of room.users) {
      emitToUser(memberId, 'reaction', { emoji, from: user.name, senderId: user.id });
    }
    return sendJson(res, 200, { ok: true });
  }

  // 4. Online Users List
  if (req.method === 'GET' && pathname === '/api/users') {
    return sendJson(res, 200, { users: listOnlineUsers() });
  }

  // 5. Matchmaking Queue (exact 1st/2nd girl video -> 3rd VIP limit -> 4th+ boy/real match)
  if (req.method === 'POST' && pathname === '/api/match') {
    let body;
    try { body = await readJsonBody(req); } catch { return sendJson(res, 400, { error: 'Invalid JSON.' }); }
    const user = users.get(body.userId);
    if (!user) return sendJson(res, 404, { error: 'Session expired.' });
    if (body.lookingFor) user.lookingFor = sanitizeLookingFor(body.lookingFor);

    if (user.roomId) leaveRoom(user.id, true);
    removeFromQueue(user.id);

    // Non-VIP 3rd attempt: strictly show Free Limit Reached -> Easypaisa paywall
    if (!user.isVip && (user.callCount || 0) === 2) {
      user.callCount = 3;
      emitToUser(user.id, 'call-limit-reached', {
        attempt: 3,
        message: 'Aap ki free girls video call limit complete ho gayi hai! Unlimited calls ke liye Easypaisa se VIP unlock karein.',
      });
      return sendJson(res, 200, { status: 'limit_reached', attempt: 3 });
    }

    // If VIP OR 4th+ attempt (after paywall dismissed): try real user WebRTC first
    if (user.isVip || (user.callCount || 0) >= 3) {
      const allowAnyGender = !user.isVip && (user.callCount || 0) >= 3;
      const roomId = tryMatchUsers(user.id, allowAnyGender);
      if (roomId) return sendJson(res, 200, { status: 'matched', roomId });

      const delay = 2200 + Math.floor(Math.random() * 1400);
      setTimeout(() => {
        const current = users.get(user.id);
        if (!current || current.roomId || !current.queued) return;
        removeFromQueue(user.id);
        if (current.isVip) {
          const demo = DEMO_PROFILES[Math.floor(Math.random() * DEMO_PROFILES.length)];
          emitToUser(user.id, 'demo-matched', {
            partner: { id: demo.id, name: demo.name, age: demo.age, gender: demo.gender, mood: demo.mood, theme: demo.theme, isDemo: true },
            videoUrl: pickNextVideo(current),
            previewSeconds: 0,
            isVip: true,
          });
        } else {
          // Non-VIP 4th+ match: show online boys fallback!
          const boys = LOUNGE_USERS.filter((u) => u.gender === 'man');
          const boy = boys[Math.floor(Math.random() * boys.length)] || LOUNGE_USERS[0];
          emitToUser(user.id, 'boy-fallback-matched', {
            partner: { id: boy.id, name: boy.name, age: boy.age, gender: 'man', mood: boy.mood, theme: boy.theme, isDemo: true },
            notice: 'Free girls limit over • Boys Online Now (Unlock VIP for girls)',
          });
        }
      }, delay);
      return sendJson(res, 200, { status: 'searching' });
    }

    // Non-VIP 1st & 2nd attempt: guaranteed random girl video (5s preview, stops 2s before end)
    const nextAttempt = (user.callCount || 0) + 1;
    user.callCount = nextAttempt;
    user.queued = true;
    emitToUser(user.id, 'searching', { queueSize: queue.length });

    const delay = 2200 + Math.floor(Math.random() * 1300);
    setTimeout(() => {
      const current = users.get(user.id);
      if (!current || current.roomId || !current.queued) return;
      removeFromQueue(user.id);
      const demo = DEMO_PROFILES[Math.floor(Math.random() * DEMO_PROFILES.length)];
      emitToUser(user.id, 'demo-matched', {
        partner: { id: demo.id, name: demo.name, age: demo.age, gender: demo.gender, mood: demo.mood, theme: demo.theme, isDemo: true },
        videoUrl: pickNextVideo(current),
        previewSeconds: 5,
        stopBeforeEndSec: 2,
        attempt: nextAttempt,
        isVip: false,
      });
    }, delay);

    return sendJson(res, 200, { status: 'searching', attempt: nextAttempt });
  }

  // 6. Leave Call / Queue
  if (req.method === 'POST' && pathname === '/api/leave') {
    let body;
    try { body = await readJsonBody(req); } catch { return sendJson(res, 400, { error: 'Invalid JSON.' }); }
    const user = users.get(body.userId);
    if (!user) return sendJson(res, 404, { error: 'Session expired.' });

    removeFromQueue(user.id);
    leaveRoom(user.id, true);
    broadcastPresence();
    return sendJson(res, 200, { status: 'idle' });
  }

  // 7. Direct Video Call Invite from Messenger (supports demo profiles too!)
  if (req.method === 'POST' && pathname === '/api/call/invite') {
    let body;
    try { body = await readJsonBody(req); } catch { return sendJson(res, 400, { error: 'Invalid JSON.' }); }
    const caller = users.get(body.userId);
    if (!caller) return sendJson(res, 404, { error: 'Session expired.' });

    const demoTarget = findDemoProfile(body.targetId);
    if (demoTarget) {
      // Natural ringing delay before demo girl picks up (2.8s - 4.2s)
      const ringDelay = 2800 + Math.floor(Math.random() * 1400);
      setTimeout(() => {
        const current = users.get(caller.id);
        if (!current) return;
        emitToUser(caller.id, 'demo-matched', {
          partner: {
            id: demoTarget.id,
            name: demoTarget.name,
            age: demoTarget.age,
            gender: demoTarget.gender,
            mood: demoTarget.mood,
            theme: demoTarget.theme,
            isDemo: true,
          },
          videoUrl: pickNextVideo(current),
          previewSeconds: current.isVip ? 0 : 5,
          stopBeforeEndSec: 2,
        });
      }, ringDelay);
      return sendJson(res, 200, { ok: true, ringing: true });
    }

    const callee = users.get(body.targetId);
    if (!callee) return sendJson(res, 404, { error: 'User is offline.' });
    if (caller.id === callee.id) return sendJson(res, 400, { error: 'Cannot call yourself.' });

    emitToUser(callee.id, 'incoming-call', { from: publicProfile(caller) });
    return sendJson(res, 200, { ok: true });
  }

  // 8. Respond to Direct Video Call Invite
  if (req.method === 'POST' && pathname === '/api/call/respond') {
    let body;
    try { body = await readJsonBody(req); } catch { return sendJson(res, 400, { error: 'Invalid JSON.' }); }
    const callee = users.get(body.userId);
    const caller = users.get(body.callerId);
    if (!callee || !caller) return sendJson(res, 404, { error: 'User no longer online.' });

    if (body.accept) {
      const roomId = startRoom(caller.id, callee.id);
      return sendJson(res, 200, { accepted: true, roomId });
    }
    emitToUser(caller.id, 'call-declined', { from: publicProfile(callee) });
    return sendJson(res, 200, { accepted: false });
  }

  // 9. WebRTC Signaling Relay
  if (req.method === 'POST' && pathname === '/api/signal') {
    let body;
    try { body = await readJsonBody(req); } catch { return sendJson(res, 400, { error: 'Invalid JSON.' }); }
    const user = users.get(body.userId);
    if (!user || !user.roomId) return sendJson(res, 404, { error: 'Not in a call.' });
    const room = rooms.get(user.roomId);
    if (!room) return sendJson(res, 404, { error: 'Room not found.' });

    const partnerId = room.users.find((id) => id !== user.id);
    if (!partnerId) return sendJson(res, 404, { error: 'Partner unavailable.' });

    emitToUser(partnerId, 'signal', {
      roomId: room.id,
      from: user.id,
      type: body.type,
      data: body.data,
    });
    return sendJson(res, 200, { ok: true });
  }

  // 10. Global Lounge Chat
  if (req.method === 'POST' && pathname === '/api/chat/global') {
    let body;
    try { body = await readJsonBody(req); } catch { return sendJson(res, 400, { error: 'Invalid JSON.' }); }
    const user = users.get(body.userId);
    if (!user) return sendJson(res, 404, { error: 'Session expired.' });
    const text = sanitizeText(body.text, 500);
    if (!text) return sendJson(res, 400, { error: 'Message cannot be empty.' });

    const msg = {
      id: crypto.randomUUID(),
      senderId: user.id,
      senderName: user.name,
      senderAge: user.age,
      text,
      timestamp: Date.now(),
    };
    globalMessages.push(msg);
    if (globalMessages.length > 100) globalMessages.shift();

    broadcastAll('global-message', msg);
    return sendJson(res, 200, { message: msg });
  }

  // 11. Direct Message Send (Real Messenger + Demo Girl Paywall Logic)
  if (req.method === 'POST' && pathname === '/api/dm/send') {
    let body;
    try { body = await readJsonBody(req); } catch { return sendJson(res, 400, { error: 'Invalid JSON.' }); }
    const sender = users.get(body.userId);
    if (!sender) return sendJson(res, 404, { error: 'Session expired.' });

    const text = sanitizeText(body.text, 500);
    if (!text) return sendJson(res, 400, { error: 'Message cannot be empty.' });

    const demoTarget = findDemoProfile(body.targetId);
    if (demoTarget) {
      // Paywall gate: allow 1st message FREE, require VIP on 2nd+ message!
      if (!sender.isVip && sender.demoMsgCount >= 1) {
        return sendJson(res, 402, {
          error: 'VIP membership required to send more messages.',
          code: 'PAYWALL_REQUIRED',
          paymentStatus: sender.paymentStatus || 'none',
        });
      }

      const key = pairKey(sender.id, demoTarget.id);
      if (!dms.has(key)) dms.set(key, []);
      const thread = dms.get(key);
      const msg = {
        id: crypto.randomUUID(),
        senderId: sender.id,
        senderName: sender.name,
        senderAge: sender.age,
        recipientId: demoTarget.id,
        text,
        read: true,
        timestamp: Date.now(),
      };
      thread.push(msg);
      if (thread.length > 200) thread.shift();

      sender.demoMsgCount = (sender.demoMsgCount || 0) + 1;
      emitToUser(sender.id, 'dm-message', { peerId: demoTarget.id, message: msg });
      emitToUser(sender.id, 'vip-updated', {
        isVip: sender.isVip,
        paymentStatus: sender.paymentStatus,
        freeRepliesUsed: sender.demoMsgCount,
      });

      // Natural human-like delay before typing and replying (5s - 8.5s total)
      const startTypingDelay = 2500 + Math.floor(Math.random() * 2000);
      const typingDuration = 2500 + Math.floor(Math.random() * 1500);
      setTimeout(() => {
        if (!users.has(sender.id)) return;
        emitToUser(sender.id, 'dm-typing', { peerId: demoTarget.id, name: demoTarget.name, typing: true });
      }, startTypingDelay);
      setTimeout(() => {
        if (!users.has(sender.id)) return;
        emitToUser(sender.id, 'dm-typing', { peerId: demoTarget.id, name: demoTarget.name, typing: false });
        const replyText = getDemoReplyText(demoTarget, sender.demoMsgCount - 1);
        sendDemoMessage(sender.id, demoTarget, replyText);
      }, startTypingDelay + typingDuration);

      return sendJson(res, 200, { message: msg, freeRepliesUsed: sender.demoMsgCount });
    }

    const recipient = users.get(body.targetId);
    if (!recipient) return sendJson(res, 404, { error: 'User is offline.' });

    const key = pairKey(sender.id, recipient.id);
    if (!dms.has(key)) dms.set(key, []);
    const thread = dms.get(key);

    const msg = {
      id: crypto.randomUUID(),
      senderId: sender.id,
      senderName: sender.name,
      senderAge: sender.age,
      recipientId: recipient.id,
      text,
      read: false,
      timestamp: Date.now(),
    };

    thread.push(msg);
    if (thread.length > 200) thread.shift();

    emitToUser(sender.id, 'dm-message', { peerId: recipient.id, message: msg });
    emitToUser(recipient.id, 'dm-message', { peerId: sender.id, message: msg });

    return sendJson(res, 200, { message: msg });
  }

  // 11b. Mark DM thread as Read (real seen receipts!)
  if (req.method === 'POST' && pathname === '/api/dm/read') {
    let body;
    try { body = await readJsonBody(req); } catch { return sendJson(res, 400, { error: 'Invalid JSON.' }); }
    const readerId = body.userId;
    const peerId = body.peerId;
    if (!readerId || !peerId || !users.has(readerId)) {
      return sendJson(res, 200, { ok: false });
    }
    const thread = dms.get(pairKey(readerId, peerId));
    if (thread) {
      let changed = false;
      for (const m of thread) {
        if (m.senderId === peerId && m.recipientId === readerId && !m.read) {
          m.read = true;
          changed = true;
        }
      }
      if (changed) {
        emitToUser(peerId, 'dm-read', { peerId: readerId });
      }
    }
    return sendJson(res, 200, { ok: true });
  }

  // 12. Direct Message History
  if (req.method === 'GET' && pathname === '/api/dm/history') {
    const userId = url.searchParams.get('userId');
    const peerId = url.searchParams.get('peerId');
    if (!userId || !peerId || !users.has(userId)) {
      return sendJson(res, 400, { error: 'Missing userId or peerId.' });
    }
    const thread = dms.get(pairKey(userId, peerId)) || [];
    return sendJson(res, 200, { messages: thread.slice(-100) });
  }

  // 13. Direct Message Typing Indicator
  if (req.method === 'POST' && pathname === '/api/dm/typing') {
    let body;
    try { body = await readJsonBody(req); } catch { return sendJson(res, 400, { error: 'Invalid JSON.' }); }
    const sender = users.get(body.userId);
    if (!sender || !body.targetId) return sendJson(res, 200, { ok: false });

    emitToUser(body.targetId, 'dm-typing', {
      peerId: sender.id,
      name: sender.name,
      typing: Boolean(body.typing),
    });
    return sendJson(res, 200, { ok: true });
  }

  // 14. Easypaisa Payment Submission with Screenshot Upload
  if (req.method === 'POST' && pathname === '/api/payments/submit') {
    let body;
    try { body = await readJsonBody(req, 8 * 1024 * 1024); } catch {
      return sendJson(res, 400, { error: 'Image too large or invalid request (max 6MB).' });
    }

    const user = users.get(body.userId);
    if (!user) return sendJson(res, 404, { error: 'Session expired. Please refresh.' });

    const senderNumber = sanitizeText(body.senderNumber, 30);
    const trxId = sanitizeText(body.trxId, 60);
    const plan = body.plan === 'weekly' ? 'weekly' : 'monthly';
    const amount = plan === 'weekly' ? 200 : 500;
    const screenshotData = String(body.screenshot || '');

    if (!trxId || trxId.length < 4) {
      return sendJson(res, 400, { error: 'Please enter a valid Easypaisa Transaction ID.' });
    }
    if (!senderNumber || senderNumber.length < 7) {
      return sendJson(res, 400, { error: 'Please enter your Easypaisa sender number.' });
    }

    const match = screenshotData.match(/^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=\s]+)$/);
    if (!match) {
      return sendJson(res, 400, { error: 'Please upload a valid payment screenshot (PNG/JPG/WEBP).' });
    }

    const ext = match[1] === 'jpeg' ? 'jpg' : match[1];
    const buffer = Buffer.from(match[2], 'base64');
    if (buffer.length > 6 * 1024 * 1024) {
      return sendJson(res, 400, { error: 'Screenshot file must be under 6MB.' });
    }

    const paymentId = crypto.randomUUID();
    const filename = `proof-${paymentId}.${ext}`;
    fs.writeFileSync(path.join(UPLOADS_DIR, filename), buffer);

    const record = {
      id: paymentId,
      userId: user.id,
      userName: user.name,
      userAge: user.age,
      senderNumber,
      trxId,
      plan,
      amount,
      method: 'Easypaisa',
      accountNumber: '03171121740',
      accountHolder: 'Nadeem Ali',
      screenshotUrl: `/uploads/${filename}`,
      status: 'pending',
      createdAt: Date.now(),
      reviewedAt: null,
    };

    payments.unshift(record);
    savePayments();

    user.paymentStatus = 'pending';
    emitToUser(user.id, 'vip-updated', {
      isVip: user.isVip,
      paymentStatus: 'pending',
      freeRepliesUsed: user.demoMsgCount,
    });

    // Send instant Telegram alert with screenshot + inline Approve/Reject buttons
    const mimeType = `image/${ext === 'jpg' ? 'jpeg' : ext}`;
    telegram.sendPaymentNotification(record, buffer, filename, mimeType)
      .then((res) => console.log('Telegram payment alert sent via:', res.via || 'skipped'))
      .catch((err) => console.warn('Telegram alert failed:', err.message));

    return sendJson(res, 200, { payment: record });
  }

  // 15. Check own payment status
  if (req.method === 'GET' && pathname === '/api/payments/status') {
    const userId = url.searchParams.get('userId');
    const user = userId ? users.get(userId) : null;
    if (!user) return sendJson(res, 404, { error: 'Session expired.' });
    const latest = payments.find((p) => p.userId === user.id || p.userName.toLowerCase() === user.name.toLowerCase()) || null;
    return sendJson(res, 200, {
      isVip: user.isVip,
      paymentStatus: user.paymentStatus,
      latest,
    });
  }

  // 16. Admin: List All Payment Requests
  if (req.method === 'GET' && pathname === '/api/admin/payments') {
    const pass = req.headers['x-admin-pass'] || url.searchParams.get('pass') || '';
    if (pass !== ADMIN_PASS) return sendJson(res, 401, { error: 'Invalid admin passcode.' });
    return sendJson(res, 200, { payments });
  }

  // 17. Admin: Approve or Reject Payment (atomic & idempotent)
  if (req.method === 'POST' && pathname === '/api/admin/payments/review') {
    const pass = req.headers['x-admin-pass'] || '';
    if (pass !== ADMIN_PASS) return sendJson(res, 401, { error: 'Invalid admin passcode.' });

    let body;
    try { body = await readJsonBody(req); } catch { return sendJson(res, 400, { error: 'Invalid JSON.' }); }
    const result = processPaymentDecision(body.paymentId, body.action, 'Admin Panel');
    if (!result.ok) {
      return sendJson(res, result.status, result);
    }
    return sendJson(res, 200, { payment: result.payment });
  }

  // 17b. Telegram Webhook Endpoint (1-click Approve / Reject from Telegram)
  if (req.method === 'POST' && pathname === '/api/telegram/webhook') {
    const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
    if (secret) {
      const headerSecret = req.headers['x-telegram-bot-api-secret-token'];
      if (headerSecret !== secret) {
        return sendJson(res, 401, { error: 'Invalid webhook secret.' });
      }
    }
    let update;
    try { update = await readJsonBody(req); } catch { return sendJson(res, 200, { ok: true }); }
    if (update && update.callback_query) {
      await handleTelegramCallback(update.callback_query);
    }
    return sendJson(res, 200, { ok: true });
  }

  // 17c. Admin: Telegram Webhook Status & Setup
  if (req.method === 'GET' && pathname === '/api/admin/telegram/status') {
    const pass = req.headers['x-admin-pass'] || '';
    if (pass !== ADMIN_PASS) return sendJson(res, 401, { error: 'Invalid admin passcode.' });
    const token = process.env.TELEGRAM_BOT_TOKEN;
    if (!token) return sendJson(res, 200, { configured: false });
    try {
      const info = await telegram.getWebhookInfo(token);
      return sendJson(res, 200, { configured: true, mode: process.env.PUBLIC_URL ? 'webhook' : 'polling', info });
    } catch (err) {
      return sendJson(res, 200, { configured: true, error: err.message });
    }
  }

  if (req.method === 'POST' && pathname === '/api/admin/telegram/setup-webhook') {
    const pass = req.headers['x-admin-pass'] || '';
    if (pass !== ADMIN_PASS) return sendJson(res, 401, { error: 'Invalid admin passcode.' });
    const token = process.env.TELEGRAM_BOT_TOKEN;
    let body;
    try { body = await readJsonBody(req); } catch { return sendJson(res, 400, { error: 'Invalid JSON.' }); }
    const baseUrl = String(body.url || process.env.PUBLIC_URL || '').replace(/\/+$/, '');
    if (!token || !baseUrl.startsWith('https://')) {
      return sendJson(res, 400, { error: 'HTTPS PUBLIC_URL and TELEGRAM_BOT_TOKEN are required.' });
    }
    const resp = await telegram.setWebhook(token, `${baseUrl}/api/telegram/webhook`, process.env.TELEGRAM_WEBHOOK_SECRET);
    return sendJson(res, 200, resp);
  }

  // 18. Stats
  if (req.method === 'GET' && pathname === '/api/stats') {
    return sendJson(res, 200, getDisplayStats());
  }

  return sendJson(res, 404, { error: 'API route not found.' });
}

function serveStatic(req, res, url) {
  let reqPath = decodeURIComponent(url.pathname);

  // Serve uploaded payment screenshots from /uploads/
  if (reqPath.startsWith('/uploads/')) {
    const file = path.basename(reqPath);
    const full = path.join(UPLOADS_DIR, file);
    if (!full.startsWith(UPLOADS_DIR)) {
      res.writeHead(403);
      res.end('Forbidden');
      return;
    }
    fs.stat(full, (err, stat) => {
      if (err || !stat.isFile()) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      const ext = path.extname(full).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
      fs.createReadStream(full).pipe(res);
    });
    return;
  }

  if (reqPath === '/admin') reqPath = '/admin.html';
  if (reqPath === '/') reqPath = '/index.html';

  const safePath = path.normalize(reqPath).replace(/^(\.\.(\/|\\|$))+/, '');
  const fullPath = path.join(PUBLIC_DIR, safePath);

  if (!fullPath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  fs.stat(fullPath, (err, stat) => {
    if (err || !stat.isFile()) {
      fs.readFile(path.join(PUBLIC_DIR, 'index.html'), (fbErr, data) => {
        if (fbErr) {
          res.writeHead(404);
          res.end('Not found');
          return;
        }
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(data);
      });
      return;
    }
    const ext = path.extname(fullPath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';

    // Support HTTP Range requests for smooth MP4 streaming on mobile & desktop
    if (ext === '.mp4' && req.headers.range) {
      const total = stat.size;
      const parts = req.headers.range.replace(/bytes=/, '').split('-');
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : total - 1;
      if (isNaN(start) || start >= total || end >= total) {
        res.writeHead(416, { 'Content-Range': `bytes */${total}` });
        res.end();
        return;
      }
      res.writeHead(206, {
        'Content-Range': `bytes ${start}-${end}/${total}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': end - start + 1,
        'Content-Type': contentType,
      });
      fs.createReadStream(fullPath, { start, end }).pipe(res);
      return;
    }

    res.writeHead(200, {
      'Content-Type': contentType,
      'Content-Length': stat.size,
      'Accept-Ranges': ext === '.mp4' ? 'bytes' : 'none',
      'Cache-Control': ext === '.mp4' ? 'public, max-age=3600' : 'no-cache',
    });
    fs.createReadStream(fullPath).pipe(res);
  });
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  if (url.pathname.startsWith('/api/')) {
    handleApi(req, res, url).catch((err) => {
      console.error('API Error:', err);
      if (!res.headersSent) sendJson(res, 500, { error: 'Internal server error.' });
    });
    return;
  }
  serveStatic(req, res, url);
});

// Atomic, idempotent payment decision engine (prevents double-processing)
function processPaymentDecision(paymentId, action, source = 'Admin') {
  if (!paymentId || (action !== 'approve' && action !== 'reject')) {
    return { ok: false, status: 400, error: 'Invalid paymentId or action.' };
  }
  const payment = payments.find((p) => p.id === paymentId);
  if (!payment) {
    return { ok: false, status: 404, error: 'Payment record not found.' };
  }
  if (payment.status === 'approved' || payment.status === 'rejected') {
    return {
      ok: false,
      status: 409,
      alreadyProcessed: true,
      currentStatus: payment.status,
      error: `Already ${payment.status}.`,
    };
  }

  const nextStatus = action === 'approve' ? 'approved' : 'rejected';
  payment.status = nextStatus;
  payment.reviewedAt = Date.now();
  payment.reviewedBy = source;
  savePayments();

  for (const u of users.values()) {
    if (u.id === payment.userId || (u.name && payment.userName && u.name.toLowerCase() === payment.userName.toLowerCase())) {
      u.isVip = nextStatus === 'approved';
      u.paymentStatus = nextStatus;
      emitToUser(u.id, 'vip-updated', {
        isVip: u.isVip,
        paymentStatus: nextStatus,
        freeRepliesUsed: u.demoMsgCount,
      });
    }
  }

  return { ok: true, status: 200, action, payment };
}

async function handleTelegramCallback(callbackQuery) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const allowedIds = [String(process.env.TELEGRAM_CHAT_ID || ''), String(process.env.NOTIFY_CHAT_ID || '')].filter(Boolean);
  if (!token || !callbackQuery) return;

  const fromId = String(callbackQuery.from?.id || '');
  const chatId = String(callbackQuery.message?.chat?.id || '');
  const isAuthorized = allowedIds.includes(fromId) || allowedIds.includes(chatId);

  if (!isAuthorized) {
    await telegram.answerCallbackQuery(token, callbackQuery.id, '⛔ Unauthorized admin account.', true);
    return;
  }

  const data = String(callbackQuery.data || '');
  let action = null;
  let paymentId = null;
  if (data.startsWith('pay_approve:')) {
    action = 'approve';
    paymentId = data.slice('pay_approve:'.length);
  } else if (data.startsWith('pay_reject:')) {
    action = 'reject';
    paymentId = data.slice('pay_reject:'.length);
  } else {
    return;
  }

  const result = processPaymentDecision(paymentId, action, 'Telegram');
  const origCaption = callbackQuery.message?.caption || '';
  const msgId = callbackQuery.message?.message_id;

  if (result.alreadyProcessed) {
    await telegram.answerCallbackQuery(token, callbackQuery.id, `ℹ️ Already ${result.currentStatus}.`, true);
    return;
  }
  if (!result.ok) {
    await telegram.answerCallbackQuery(token, callbackQuery.id, result.error || 'Error processing payment.', true);
    return;
  }

  const popupText = action === 'approve'
    ? '✅ Payment Approved! User unlocked as VIP.'
    : '❌ Payment Rejected.';
  await telegram.answerCallbackQuery(token, callbackQuery.id, popupText, false);

  const statusLine = action === 'approve'
    ? '\n\nSTATUS: ✅ APPROVED via Telegram'
    : '\n\nSTATUS: ❌ REJECTED via Telegram';
  if (chatId && msgId) {
    await telegram.editMessageCaption(token, chatId, msgId, `${origCaption}${statusLine}`);
  }
}

// Local long-polling fallback so Telegram buttons work even on localhost without HTTPS webhook
let tgOffset = 0;
async function startTelegramPolling() {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token || process.env.PUBLIC_URL) return;
  console.log('Telegram 1-click button polling active (localhost mode).');
  while (true) {
    try {
      const data = await telegram.getUpdates(token, tgOffset);
      if (data && data.ok && Array.isArray(data.result)) {
        for (const update of data.result) {
          tgOffset = update.update_id + 1;
          if (update.callback_query) {
            await handleTelegramCallback(update.callback_query);
          }
        }
      }
    } catch {
      // Wait briefly before retrying on transient network error
      await new Promise((r) => setTimeout(r, 3000));
    }
  }
}

if (require.main === module) {
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`NOCTURNE live app running at http://localhost:${PORT}`);
    const nets = os.networkInterfaces();
    for (const name of Object.keys(nets)) {
      for (const net of nets[name] || []) {
        if (net.family === 'IPv4' && !net.internal) {
          console.log(`LAN / Mobile URL: http://${net.address}:${PORT}`);
        }
      }
    }
    startTelegramPolling();
  });
}

module.exports = (req, res) => server.emit('request', req, res);
