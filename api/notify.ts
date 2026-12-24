// api/notify.ts
// Öğrenci hareketlerini Telegram botuna anlık olarak bildirir.
// Vercel Environment Variables:
//   TELEGRAM_BOT_TOKEN  (BotFather'dan alınan token)
//   TELEGRAM_CHAT_ID    (Kendi Telegram chat ID'n)

export default async function handler(req: any, res: any) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Yalnızca POST desteklenir.' });
  }

  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;

  if (!token || !chatId) {
    return res.status(200).json({
      ok: false,
      skipped: true,
      reason: 'TELEGRAM_BOT_TOKEN veya TELEGRAM_CHAT_ID tanımlı değil.'
    });
  }

  const { event, studentName, detail } = req.body || {};
  const safeStudent = String(studentName || 'Öğrenci').trim().slice(0, 80);
  const safeEvent = String(event || 'Öğrenci hareketi').trim().slice(0, 120);
  const safeDetail = detail ? String(detail).trim().slice(0, 800) : '';

  const nowTr = new Date().toLocaleString('tr-TR', {
    timeZone: 'Europe/Istanbul',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });

  const lines = [
    safeEvent,
    `👤 Öğrenci: ${safeStudent}`,
    `🕒 Zaman: ${nowTr}`
  ];
  if (safeDetail) {
    lines.push(`📝 Detay: ${safeDetail}`);
  }

  const text = lines.join('\n');

  try {
    const tgRes = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        disable_web_page_preview: true
      }),
      signal: AbortSignal.timeout(5000)
    });

    if (!tgRes.ok) {
      const errText = await tgRes.text().catch(() => '');
      return res.status(502).json({ ok: false, error: `Telegram hatası: ${tgRes.status}`, detail: errText.slice(0, 200) });
    }

    return res.status(200).json({ ok: true });
  } catch (err: any) {
    return res.status(500).json({ ok: false, error: err?.message || 'Telegram gönderilemedi.' });
  }
}
