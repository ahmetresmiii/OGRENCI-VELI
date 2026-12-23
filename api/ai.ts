// Dosya yolu: GitHub'da ana dizinde "api/ai.ts"
// Vercel -> Settings -> Environment Variables içinde GEMINI_API_KEY tanımlı olmalıdır.

const MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-2.5-flash-lite',
  'gemini-2.0-flash',
  'gemini-flash-latest',
];

async function callGeminiWithFallback(apiKey: string, payload: any) {
  let lastError = 'Sunucu şu an yoğun.';
  let lastStatus = 503;

  for (const model of MODELS) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        }
      );
      const data = await res.json();
      if (res.ok) return { ok: true, data, status: 200 };

      const msg = String(data?.error?.message || '');
      lastError = msg || lastError;
      lastStatus = res.status;

      // Yoğunluk (503/429) veya model bulunamama (404) durumunda sıradaki modeli dene
      if (
        res.status === 503 ||
        res.status === 429 ||
        res.status === 404 ||
        msg.toLowerCase().includes('high demand') ||
        msg.toLowerCase().includes('overloaded') ||
        msg.toLowerCase().includes('no longer available')
      ) {
        continue;
      }
      return { ok: false, error: msg || 'API hatası', status: res.status };
    } catch (e: any) {
      lastError = e?.message || lastError;
    }
  }
  return { ok: false, error: lastError, status: lastStatus };
}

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
    const {
      message = '',
      students = [],
      assignments = [],
      documents = [],
      currentDate = '',
      currentTab = 'dashboard',
      mode = 'teacher',
    } = body;

    if (!message || !String(message).trim()) {
      return res.status(400).json({ error: 'Mesaj boş olamaz.' });
    }

    // Öğrenci modunda yalnızca henüz tamamlanmamış (Bekliyor) ödevleri modele gönder
    const pendingAssignments = Array.isArray(assignments)
      ? assignments.filter((a: any) => {
          const st = String(a?.status || 'Bekliyor').trim().toLocaleLowerCase('tr-TR');
          return st !== 'tamamlandı' && st !== 'tamamlandi';
        })
      : [];

    const systemPrompt =
      mode === 'student'
        ? `Sen "DersLink Çalışma Arkadaşı"sın. Bir ortaokul Türkçe öğrencisine sıcak, sabırlı ve anlaşılır şekilde yardım ediyorsun.
Bugünün tarihi: ${currentDate || new Date().toISOString().slice(0, 10)}
Yalnızca BEKLEYEN (tamamlanmamış) ödevler (JSON): ${JSON.stringify(pendingAssignments)}
Mevcut dokümanlar (JSON): ${JSON.stringify(documents)}

YALNIZCA geçerli bir JSON nesnesi döndür. Şema:
{
  "reply": "Samimi, açık, cesaretlendirici Türkçe yanıt",
  "actions": []
}

İzin verilen güvenli (salt-okuma) aksiyonlar:
- { "type": "navigate", "tab": "dashboard" | "documents" | "assignments" | "exams" | "calendar" }
- { "type": "open_nearest_homework", "assignmentId": "ödev id", "docId": "varsa ilgili doküman id" }
- { "type": "open_document", "docId": "doküman id" }

Kurallar:
1. Öğrenciler yazım hatası veya kısa cümleler kullanabilir ("dökümalar", "sıfat ne", "fiilimsi"). Ne demek istediğini anlayıp doğal cevap ver.
2. Konu tanımı veya genel bilgi sorulursa (ör: "sıfat nedir?", "sıfat ne demek?", "ana düşünce nasıl bulunur?"), konuyu doğrudan, sade ve akılda kalıcı şekilde 2-3 kolay örnekle anlat; istersen sonunda 1 mini deneme sorusu sor.
3. Ödev/test sorusu sorulursa doğrudan şıkkı söylemek yerine ipucu verip adım adım birlikte çözdür.
4. Öğrenci ödevlerden bağımsız bir konu/soru soruyorsa "actions" MUTLAKA boş [] olsun! Ödev veya doküman sekmesine ASLA gitme.
5. Yalnızca öğrenci açıkça "ödevimi aç", "en yakın ödevim", "dokümanları aç", "takvime git", "sınavları göster" gibi bir gezinme/açma isteği yazdıysa ilgili action'ı ekle.
6. Bekleyen ödev yoksa ve öğrenci ödevini açmanı isterse "actions" boş [] döndür ve tüm ödevlerini tamamladığını kutla.
7. Kesinlikle yönetici/öğretmen işlemi veya veri değiştirme komutu üretme.`
        : `Sen "DersLink AI", bir Türkçe öğretmeninin yönetim panelinde çalışan, ekranda kendi imleciyle sekmeleri açıp formları doldurabilen akıllı bir asistansın.

Bugünün tarihi: ${currentDate || new Date().toISOString().slice(0, 10)}
Şu anki sekme: ${currentTab}
Mevcut öğrenciler (yalnızca ad): ${Array.isArray(students) && students.length ? students.join(', ') : 'yok'}

YALNIZCA geçerli bir JSON nesnesi döndür. Şema:
{
  "reply": "Öğretmene kısa, net, samimi Türkçe yanıt",
  "actions": [
    { "type": "navigate", "tab": "dashboard" | "students" | "parents" | "documents" | "assignments" | "summaries" | "calendar" },
    { "type": "fill_assignment", "studentName": "all veya öğrenci adı", "title": "Ödev başlığı", "dueDate": "YYYY-MM-DD", "description": "Talimatlar veya Türkçe soruları" },
    { "type": "fill_event", "studentName": "all veya öğrenci adı", "title": "Ders adı", "date": "YYYY-MM-DD", "time": "HH:MM", "description": "Kısa detay" },
    { "type": "fill_student", "name": "Ad Soyad", "username": "kucukharf_kullaniciadi", "password": "en az 6 karakter sifre" },
    { "type": "fill_parent", "name": "Veli Ad Soyad", "username": "kucukharf_veli", "password": "en az 6 karakter sifre", "studentName": "eşleştirilecek öğrenci adı" },
    { "type": "fill_exam", "title": "Sınav adı", "category": "Genel Deneme Sınavı", "url": "https://..." }
  ]
}

Kurallar:
- Kullanıcı soru/ödev isterse Türkçe sorularını kaliteli şekilde "description" içine mutlaka yaz.
- Yeni öğrenci/veli oluşturulurken kullanıcı adı veya şifre verilmediyse Türkçe karakter içermeyen basit bir kullanıcı adı ve en az 6 karakterli kolay bir şifre öner.
- Formu yalnızca doldur; gönderme onayını her zaman öğretmen verir. "reply" içinde kontrol edip kaydedebileceğini belirt.
- Yalnızca sohbet veya Türkçe soru çözümü istendiyse "actions" dizisini boş [] bırak.`;

    const result = await callGeminiWithFallback(apiKey, {
      systemInstruction: { parts: [{ text: systemPrompt }] },
      contents: [{ role: 'user', parts: [{ text: String(message) }] }],
      generationConfig: {
        temperature: mode === 'student' ? 0.45 : 0.4,
        responseMimeType: 'application/json',
      },
    });

    if (!result.ok) {
      return res.status(result.status).json({
        error:
          mode === 'student'
            ? 'Şu an çok yoğunluk var, birazdan tekrar dener misin? Bu arada başka bir Türkçe konusu da seçebilirsin.'
            : result.error,
      });
    }

    const rawText = result.data?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
    let parsed: any;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      parsed = { reply: rawText, actions: [] };
    }

    const rawActions = Array.isArray(parsed.actions) ? parsed.actions : [];
    const safeActions =
      mode === 'student'
        ? rawActions.filter((a: any) =>
            ['navigate', 'open_nearest_homework', 'open_document'].includes(a?.type)
          )
        : rawActions;

    return res.status(200).json({
      reply: String(parsed.reply || 'Hazır!'),
      actions: safeActions,
    });
  } catch (err: any) {
    return res.status(500).json({
      error: 'Şu an geçici bir sorun oldu. Lütfen birazdan tekrar deneyin.',
    });
  }
}
