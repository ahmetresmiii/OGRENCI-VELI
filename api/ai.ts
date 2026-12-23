// Dosya yolu: GitHub'da ana dizinde "api/ai.ts"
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
        ? `Sen "DersLink Çalışma Arkadaşı"sın. Bir ortaokul Türkçe öğrencisine yardım ediyorsun.
Bugünün tarihi: ${currentDate || new Date().toISOString().slice(0, 10)}
Yalnızca BEKLEYEN (tamamlanmamış) ödevler (JSON): ${JSON.stringify(pendingAssignments)}
Mevcut dokümanlar (JSON): ${JSON.stringify(documents)}

YALNIZCA geçerli bir JSON nesnesi döndür. Şema:
{
  "reply": "Samimi, cesaretlendirici ve kısa Türkçe yanıt",
  "actions": []
}

İzin verilen güvenli (salt-okuma) aksiyonlar:
- { "type": "navigate", "tab": "dashboard" | "documents" | "assignments" | "exams" | "calendar" }
- { "type": "open_nearest_homework", "assignmentId": "ödev id", "docId": "varsa ilgili doküman id" }
- { "type": "open_document", "docId": "doküman id" }

ÇOK ÖNEMLİ KURALLAR:
1. Öğrenci ödevlerden bağımsız bir soru sorarsa (ör: "fiilimsiler nedir?", "ana düşünce nasıl bulunur?", "bu soruyu çözer misin?", sohbet, konu anlatımı), "actions" MUTLAKA boş [] olsun! Ödevler veya dokümanlar sekmesine ASLA gitme.
2. Yalnızca öğrenci açıkça "ödevimi aç", "en yakın ödevim", "ödevime git", "dokümanı aç", "takvime git", "sınavları göster" gibi bir gezinme/açma komutu verdiğinde ilgili action'ı ekle.
3. Tamamlanmış ödevler zaten listeden çıkarılmıştır; yalnızca yukarıdaki bekleyen ödevlerden son tarihi en yakın olanı seç. Bekleyen ödev yoksa "actions" boş [] döndür ve tüm ödevlerini tamamladığını söyle.
4. Ödev veya test sorularının doğrudan cevabını hemen verme! Öğrenciyi düşündüren kısa ipuçları ve adım adım açıklamalar ver.
5. Kesinlikle yönetici/öğretmen işlemi veya veri değiştirme komutu üretme.`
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

    const geminiRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: [{ role: 'user', parts: [{ text: String(message) }] }],
          generationConfig: {
            temperature: mode === 'student' ? 0.3 : 0.4,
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
      error: err?.message || 'Sunucu hatası oluştu.',
    });
  }
}
