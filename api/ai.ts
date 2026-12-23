// Dosya yolu: GitHub'da ana dizinde "api/ai.ts" olarak oluşturun.
// Vercel -> Settings -> Environment Variables içinde GEMINI_API_KEY tanımlı olmalıdır.

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Yalnızca POST desteklenir.' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: 'GEMINI_API_KEY Vercel Environment Variables içinde bulunamadı.' });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    const { message = '', students = [], currentDate = '', currentTab = 'dashboard' } = body;

    if (!message || !String(message).trim()) {
      return res.status(400).json({ error: 'Mesaj boş olamaz.' });
    }

    const systemPrompt = `Sen "DersLink AI", bir Türkçe öğretmeninin yönetim panelinde çalışan, ekranda kendi imleciyle sekmeleri açıp formları doldurabilen akıllı bir asistansın.

Bugünün tarihi: ${currentDate || new Date().toISOString().slice(0, 10)}
Şu anki sekme: ${currentTab}
Mevcut öğrenciler (yalnızca ad): ${Array.isArray(students) && students.length ? students.join(', ') : 'yok'}

YALNIZCA geçerli bir JSON nesnesi döndür. Şema:
{
  "reply": "Öğretmene kısa, net, samimi Türkçe yanıt (soru ürettiysen özeti veya notu buraya yaz)",
  "actions": [
    // İsteğe bağlı, sırayla çalıştırılacak arayüz komutları:
    // 1) Sekme değiştirme:
    { "type": "navigate", "tab": "dashboard" | "students" | "parents" | "documents" | "assignments" | "summaries" | "calendar" },
    // 2) Ödev formu doldurma (önce navigate: "assignments" ekle):
    { "type": "fill_assignment", "studentName": "all veya öğrenci adı", "title": "Ödev başlığı", "dueDate": "YYYY-MM-DD", "description": "Talimatlar veya hazırlanan Türkçe soruları" },
    // 3) Takvime ders formu doldurma (önce navigate: "calendar" ekle):
    { "type": "fill_event", "studentName": "all veya öğrenci adı", "title": "Ders adı", "date": "YYYY-MM-DD", "time": "HH:MM", "description": "Kısa detay" }
  ]
}

Kurallar:
- Kullanıcı soru/ödev/test isterse Türkçe sorularını kaliteli, öğrencinin sınıf düzeyine uygun ve cevap anahtarını ayrı/net şekilde "description" içine yaz.
- Formu yalnızca doldur; gönderme işlemini öğretmen onaylayacak. "reply" içinde kontrol edip kaydedebileceğini kısaca belirt.
- Öğrenci adı net değilse "all" kullanma, "reply" içinde sorabilirsin veya en yakın eşleşeni seç.
- Yalnızca sohbet veya Türkçe soru çözümü istendiyse "actions" dizisini boş [] bırak.`;

    const geminiRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: [{ role: 'user', parts: [{ text: String(message) }] }],
          generationConfig: {
            temperature: 0.4,
            responseMimeType: 'application/json',
          },
        }),
      }
    );

    const data = await geminiRes.json();
    if (!geminiRes.ok) {
      return res.status(geminiRes.status).json({
        error: data?.error?.message || 'Gemini API hatası oluştu.',
      });
    }

    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
    let parsed: any;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      parsed = { reply: rawText, actions: [] };
    }

    return res.status(200).json({
      reply: String(parsed.reply || 'Hazır!'),
      actions: Array.isArray(parsed.actions) ? parsed.actions : [],
    });
  } catch (err: any) {
    return res.status(500).json({
      error: err?.message || 'Sunucu hatası oluştu.',
    });
  }
}
