const PROXY_URL = 'https://telegram-dacoumennt-api.vercel.app/api/proxy';

function buildPaymentActionMarkup(paymentId) {
  return {
    inline_keyboard: [
      [
        { text: '✅ Approve VIP', callback_data: `pay_approve:${paymentId}` },
        { text: '❌ Reject', callback_data: `pay_reject:${paymentId}` },
      ],
    ],
  };
}

function escapeMd(val) {
  return String(val ?? '').replace(/[_*[\]()~`>#+=|{}.!-]/g, (ch) => `\\${ch}`);
}

function formatPaymentCaption(record) {
  const planLabel = record.plan === 'weekly' ? 'Weekly VIP (Rs. 200)' : 'Monthly VIP (Rs. 500)';
  return [
    '🚀 *NEW EASYPAISA PAYMENT* 🚀',
    '',
    `👤 *User:* ${String(record.userName || 'User').replace(/[*_`]/g, '')} (${record.userAge || '18+'})`,
    `📦 *Plan:* ${planLabel}`,
    `💰 *Amount:* ${record.amount} PKR`,
    `💳 *Method:* Easypaisa (03171121740 • Nadeem Ali)`,
    `📱 *Sender No:* \`${record.senderNumber}\``,
    `🧾 *TRX ID:* \`${record.trxId}\``,
    `🆔 *Payment ID:* \`${record.id}\``,
    '',
    '✅ *Action Required:* Tap a button below or verify in Admin Panel.',
  ].join('\n');
}

async function sendPhotoDirect(buffer, filename, mimeType, caption, token, chatId, replyMarkup) {
  const form = new FormData();
  form.append('chat_id', String(chatId));
  form.append('caption', caption);
  form.append('parse_mode', 'Markdown');
  if (replyMarkup) {
    form.append('reply_markup', JSON.stringify(replyMarkup));
  }
  const blob = new Blob([buffer], { type: mimeType || 'image/jpeg' });
  form.append('photo', blob, filename || 'proof.jpg');

  const res = await fetch(`https://api.telegram.org/bot${token}/sendPhoto`, {
    method: 'POST',
    body: form,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok) {
    throw new Error(data.description || `Telegram sendPhoto failed (${res.status})`);
  }
  return { via: 'direct', result: data.result };
}

async function sendPhotoViaProxy(buffer, filename, mimeType, caption, token, chatId) {
  const form = new FormData();
  form.append('token', token);
  form.append('chatid', String(chatId));
  form.append('caption', caption);
  form.append('parse_mode', 'Markdown');
  const blob = new Blob([buffer], { type: mimeType || 'image/jpeg' });
  form.append('picture', blob, filename || 'proof.jpg');

  const res = await fetch(PROXY_URL, {
    method: 'POST',
    body: form,
  });
  const text = await res.text().catch(() => '');
  if (!res.ok) {
    throw new Error(`Proxy send failed (${res.status}): ${text.slice(0, 120)}`);
  }
  return { via: 'proxy', result: text };
}

async function sendPaymentNotification(record, screenshotBuffer, filename, mimeType) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chatId) {
    return { skipped: true, reason: 'Telegram env vars not configured' };
  }

  const caption = formatPaymentCaption(record);
  const replyMarkup = buildPaymentActionMarkup(record.id);

  // Always try direct Telegram Bot API first so inline Approve/Reject buttons work
  try {
    return await sendPhotoDirect(screenshotBuffer, filename, mimeType, caption, token, chatId, replyMarkup);
  } catch (directErr) {
    console.warn('Direct Telegram sendPhoto failed, falling back to proxy:', directErr.message);
    return await sendPhotoViaProxy(screenshotBuffer, filename, mimeType, caption, token, chatId);
  }
}

async function answerCallbackQuery(token, callbackQueryId, text, showAlert = false) {
  try {
    await fetch(`https://api.telegram.org/bot${token}/answerCallbackQuery`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        callback_query_id: callbackQueryId,
        text,
        show_alert: showAlert,
      }),
    });
  } catch (err) {
    console.warn('answerCallbackQuery failed:', err.message);
  }
}

async function editMessageCaption(token, chatId, messageId, caption) {
  try {
    await fetch(`https://api.telegram.org/bot${token}/editMessageCaption`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        message_id: messageId,
        caption,
        reply_markup: { inline_keyboard: [] },
      }),
    });
  } catch (err) {
    console.warn('editMessageCaption failed:', err.message);
  }
}

async function getWebhookInfo(token) {
  const res = await fetch(`https://api.telegram.org/bot${token}/getWebhookInfo`);
  return res.json();
}

async function setWebhook(token, url, secretToken) {
  const body = {
    url,
    allowed_updates: ['callback_query', 'message'],
  };
  if (secretToken) body.secret_token = secretToken;
  const res = await fetch(`https://api.telegram.org/bot${token}/setWebhook`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return res.json();
}

async function getUpdates(token, offset) {
  const params = new URLSearchParams({
    timeout: '25',
    allowed_updates: JSON.stringify(['callback_query']),
  });
  if (offset) params.set('offset', String(offset));
  const res = await fetch(`https://api.telegram.org/bot${token}/getUpdates?${params.toString()}`);
  return res.json();
}

function formatNewUserAlert(user, ip) {
  return [
    '🟢 *NEW USER JOINED* 🟢',
    '',
    `👤 *Name:* ${String(user.name || 'User').replace(/[*_`]/g, '')}`,
    `🎂 *Age:* ${user.age}`,
    `⚧ *Gender:* ${user.gender}`,
    `🎯 *Looking For:* ${user.lookingFor}`,
    `✨ *Mood:* ${user.mood || 'Down to Chat'}`,
    ip ? `🌐 *IP:* \`${ip}\`` : null,
    `🆔 *User ID:* \`${user.id}\``,
    `🕒 *Time:* ${new Date().toLocaleString('en-PK', { timeZone: 'Asia/Karachi' })}`,
  ].filter(Boolean).join('\n');
}

async function sendNewUserNotification(user, ip) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chatId) {
    return { skipped: true, reason: 'Telegram env vars not configured' };
  }
  const text = formatNewUserAlert(user, ip);

  // Try direct Telegram sendMessage first
  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: String(chatId),
        text,
        parse_mode: 'Markdown',
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.ok) {
      throw new Error(data.description || `Telegram sendMessage failed (${res.status})`);
    }
    return { via: 'direct', result: data.result };
  } catch (directErr) {
    console.warn('Direct Telegram sendMessage failed, falling back to proxy:', directErr.message);
    // Fallback to Vercel proxy with a tiny clean PNG image + caption
    const png = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
      'base64'
    );
    return await sendPhotoViaProxy(png, 'new-user.png', 'image/png', text, token, chatId);
  }
}

module.exports = {
  buildPaymentActionMarkup,
  formatPaymentCaption,
  formatNewUserAlert,
  sendPhotoDirect,
  sendPhotoViaProxy,
  sendPaymentNotification,
  sendNewUserNotification,
  answerCallbackQuery,
  editMessageCaption,
  getWebhookInfo,
  setWebhook,
  getUpdates,
};
