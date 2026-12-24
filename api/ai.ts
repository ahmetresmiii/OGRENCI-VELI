// Vercel Serverless Function — Gemini AI proxy (zero extra npm dependencies)
// GEMINI_API_KEY Vercel Environment Variables içinde Secret olarak tanımlanmalıdır.

const MODEL_FALLBACKS = [
  'gemini-3.1-flash-lite',
  'gemini-3.5-flash-lite',
  'gemini-3.6-flash',
  'gemini-3.8-flash',
];

async function callGeminiWithFallback(apiKey: string, payload: any, timeoutMs = 8500) {
  let lastError = 'AI servisi şu an yoğun.';
  let lastStatus = 503;

  for (const model of MODEL_FALLBACKS) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
          signal: controller.signal,
        }
      );
      clearTimeout(timer);

      if (res.ok) {
        const data = await res.json();
        return { ok: true as const, data };
      }

      lastStatus = res.status;
      const errData = await res.json().catch(() => ({}));
      lastError = errData?.error?.message || `HTTP ${res.status}`;

      // Geçici/model hatalarında sıradaki modele geç
      if ([404, 429, 500, 502, 503, 504].includes(res.status)) {
        continue;
      }
      return { ok: false as const, status: res.status, error: lastError };
    } catch (e: any) {
      clearTimeout(timer);
      lastError = e?.name === 'AbortError' ? 'Zaman aşımı' : (e?.message || 'Ağ hatası');
      lastStatus = 504;
      continue;
    }
  }

  return { ok: false as const, status: lastStatus, error: lastError };
}

function safeParseModelResponse(rawText: string): { reply: string; actions: any[]; suggestedVideoId?: string | null } {
  const cleaned = String(rawText || '')
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  try {
    const obj = JSON.parse(cleaned);
    return {
      reply: typeof obj?.reply === 'string' ? obj.reply : '',
      actions: Array.isArray(obj?.actions) ? obj.actions : [],
      suggestedVideoId: typeof obj?.suggestedVideoId === 'string' ? obj.suggestedVideoId : null,
    };
  } catch {
    const replyMatch = cleaned.match(/"reply"\s*:\s*"([\s\S]*?)"\s*(?:,\s*"(?:actions|suggestedVideoId)"|\})/);
    if (replyMatch && replyMatch[1]) {
      return {
        reply: replyMatch[1].replace(/\\n/g, '\n').replace(/\\"/g, '"'),
        actions: [],
        suggestedVideoId: null,
      };
    }
    return { reply: cleaned.replace(/^\{|\}$/g, '').trim(), actions: [], suggestedVideoId: null };
  }
}

export default async function handler(req: any, res: any) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Yalnızca POST desteklenir.' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: 'GEMINI_API_KEY tanımlı değil.' });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    const {
      message = '',
      students = [],
      parents = [],
      assignments = [],
      documents = [],
      exams = [],
      events = [],
      categories = [],
      aiLogsCount = 0,
      currentDate = '',
      currentTab = 'dashboard',
      mode = 'teacher',
    } = body;

    if (!message || !String(message).trim()) {
      return res.status(400).json({ error: 'Mesaj boş olamaz.' });
    }

    const pendingAssignments = Array.isArray(assignments)
      ? assignments.filter((a: any) => {
          const st = String(a?.status || 'Bekliyor').trim().toLocaleLowerCase('tr-TR');
          return st !== 'tamamlandı' && st !== 'tamamlandi';
        })
      : [];

    const videoDocs = Array.isArray(documents)
      ? documents.filter((d: any) => String(d?.type || '').toLowerCase() === 'video')
      : [];
    const nonVideoDocs = Array.isArray(documents)
      ? documents.filter((d: any) => String(d?.type || '').toLowerCase() !== 'video')
      : [];

    const systemPrompt =
      mode === 'student'
        ? `Sen "DersLink Çalışma Arkadaşı"sın. Bir ortaokul Türkçe öğrencisine sıcak, sabırlı ve anlaşılır şekilde yardım ediyorsun.
Bugünün tarihi: ${currentDate || new Date().toISOString().slice(0, 10)}
Yalnızca BEKLEYEN (tamamlanmamış) ödevler (JSON): ${JSON.stringify(pendingAssignments)}
Mevcut dokümanlar (video hariç, JSON): ${JSON.stringify(nonVideoDocs.map((d: any) => ({ id: d.id, title: d.title, category: d.category, type: d.type })))}
Konu anlatımı videoları (JSON): ${JSON.stringify(videoDocs.map((d: any) => ({ id: d.id, title: d.title, notes: d.teacherNotes })))}

YALNIZCA geçerli JSON döndür:
{
  "reply": "Samimi, açık, cesaretlendirici Türkçe yanıt",
  "suggestedVideoId": "Eğer soru yukarıdaki videolardan biriyle ilgiliyse onun id değeri, yoksa null",
  "actions": []
}

İzin verilen güvenli (salt-okuma) aksiyonlar:
- { "type": "navigate", "tab": "dashboard" | "documents" | "assignments" | "exams" | "calendar" }
- { "type": "open_nearest_homework", "assignmentId": "ödev id", "docId": "varsa ilgili doküman id" }
- { "type": "open_document", "docId": "doküman id" }

Kurallar:
1. "reply" içinde önemli kavramları **kalın** yazabilir, maddeler ve kısa oklar (→) kullanabilirsin. Örnek verirken çift tırnak (") yerine tek tırnak (') veya «» kullan.
2. Öğrencinin sorduğu konu yukarıdaki "Konu anlatımı videoları" listesindeki bir videoyla ilgiliyse:
   - Konuyu "reply" içinde sade ve örnekli şekilde anlat.
   - "suggestedVideoId" alanına o videonun "id" değerini yaz.
   - Öğrenci sekme açmanı istemediyse "actions" boş [] kalsın.
3. Konu tanımı/genel bilgi sorulursa doğrudan sade ve 2-3 örnekle anlat; ödev/test şıklarında doğrudan cevap yerine ipucu ver.
4. Yalnızca öğrenci açıkça gezinme/açma isterse action ekle.
5. Kesinlikle yönetici/öğretmen işlemi veya veri değiştirme komutu üretme.`
        : `Sen "DersLink Süper Yönetici AI"sın. Türkçe öğretmeni panelinde bir insanın yapabileceği TÜM yönetim işlemlerini canlı imleçle ve öğretmen onayıyla yapabilirsin.

Bugünün tarihi: ${currentDate || new Date().toISOString().slice(0, 10)}
Şu anki sekme: ${currentTab}

SEKME ADLARIN (birebir bil!):
- "dashboard" → Genel Analiz
- "students" → Öğrenciler
- "parents" → Veliler
- "documents" → Dokümanlar (PDF, Google Doc, Not)
- "assignments" → Ödev & Sınav (yeni ödev/sınav oluşturma ekranı)
- "summaries" → Ödevler (eski adı Özetler — öğrencilerin teslim ettiği gelen ödevler!)
- "calendar" → Takvim (ders ve etkinlikler)
- "aiLogs" → Çalışma Arkadaşı Yönetim (alt sekmeler: "chats" Sohbet Geçmişi, "videos" Dosya Ekle & Videolar)

GÜNCEL VERİ ÖZETİ:
- Öğrenciler: ${JSON.stringify((Array.isArray(students) ? students : []).slice(0, 60))}
- Veliler: ${JSON.stringify((Array.isArray(parents) ? parents : []).slice(0, 60))}
- Kategoriler: ${JSON.stringify(categories)}
- Dokümanlar (video hariç, ${nonVideoDocs.length} adet): ${JSON.stringify(nonVideoDocs.slice(0, 120).map((d: any) => ({ id: d.id, title: d.title, category: d.category, type: d.type })))}
- Konu Anlatım Videoları (${videoDocs.length} adet): ${JSON.stringify(videoDocs.slice(0, 60).map((d: any) => ({ id: d.id, title: d.title, notes: d.teacherNotes })))}
- Ödevler (${Array.isArray(assignments) ? assignments.length : 0} adet): ${JSON.stringify((Array.isArray(assignments) ? assignments : []).slice(0, 80).map((a: any) => ({ id: a.id, title: a.title, studentId: a.studentId, status: a.status, dueDate: a.dueDate })))}
- Sınavlar (${Array.isArray(exams) ? exams.length : 0} adet): ${JSON.stringify((Array.isArray(exams) ? exams : []).slice(0, 60).map((e: any) => ({ id: e.id, title: e.title, category: e.category })))}
- Takvim Dersleri (${Array.isArray(events) ? events.length : 0} adet): ${JSON.stringify((Array.isArray(events) ? events : []).slice(0, 60).map((e: any) => ({ id: e.id, title: e.title, date: e.date, time: e.time })))}
- AI Sohbet Kayıt Sayısı: ${aiLogsCount}

YALNIZCA geçerli bir JSON nesnesi döndür:
{
  "reply": "Öğretmene net, kısa, samimi Türkçe yanıt",
  "actions": [ ... ]
}

KULLANABİLECEĞİN TÜM AKSİYONLAR:
1. Sekme açma:
   { "type": "navigate", "tab": "dashboard"|"students"|"parents"|"documents"|"assignments"|"summaries"|"calendar"|"aiLogs", "subTab": "chats"|"videos" (sadece aiLogs için opsiyonel) }
2. Form doldurma (öğretmen kontrol edip kaydeder):
   - { "type": "fill_assignment", "studentName": "all veya öğrenci adı", "title": "...", "dueDate": "YYYY-MM-DD", "description": "..." }
   - { "type": "fill_event", "studentName": "all veya öğrenci adı", "title": "...", "date": "YYYY-MM-DD", "time": "HH:MM", "description": "..." }
   - { "type": "fill_student", "name": "...", "username": "...", "password": "..." }
   - { "type": "fill_parent", "name": "...", "username": "...", "password": "...", "studentName": "..." }
   - { "type": "fill_exam", "title": "...", "category": "...", "url": "https://..." }
3. Doküman yönetimi (onay kartı çıkar):
   - { "type": "create_documents", "items": [{ "title": "...", "category": "...", "docType": "pdf"|"google-doc"|"note", "url": "...", "teacherNotes": "...", "studentNames": ["all"] }] }
   - { "type": "update_documents", "items": [{ "docId": "...", "title": "...", "category": "...", "teacherNotes": "...", "url": "...", "studentNames": ["..."] }] }
   - { "type": "delete_documents", "scope": "all"|"except"|"ids", "docIds": ["..."], "keepIds": ["..."], "reason": "..." }
4. Kategori yönetimi (onay kartı çıkar):
   - { "type": "create_categories", "categories": ["Kategori 1", "Kategori 2"] }
   - { "type": "delete_categories", "categories": ["Kategori 1"] }
5. Toplu/tekli ödev, sınav, takvim, öğrenci, veli yönetimi (onay kartı çıkar):
   - { "type": "create_assignments", "items": [{ "studentName": "all veya ad", "title": "...", "dueDate": "YYYY-MM-DD", "description": "..." }] }
   - { "type": "delete_assignments", "scope": "all"|"except"|"ids", "ids": ["..."], "keepIds": ["..."] }
   - { "type": "create_exams", "items": [{ "title": "...", "category": "...", "url": "https://..." }] }
   - { "type": "delete_exams", "scope": "all"|"ids", "ids": ["..."] }
   - { "type": "delete_events", "scope": "all"|"ids", "ids": ["..."] }
   - { "type": "delete_students", "scope": "ids", "ids": ["..."] }
   - { "type": "delete_parents", "scope": "ids", "ids": ["..."] }
6. Çalışma Arkadaşı Yönetim (onay kartı çıkar):
   - { "type": "update_videos", "items": [{ "videoId": "...", "title": "...", "teacherNotes": "..." }] }
   - { "type": "delete_videos", "scope": "all"|"except"|"ids", "ids": ["..."], "keepIds": ["..."] }
   - { "type": "delete_ai_logs", "scope": "all" }

KRİTİK KURALLAR:
- "X dışındaki tüm ..." / "şu hariç hepsini sil" denirse ASLA onlarca silinecek ID yazma! HER ZAMAN "scope": "except" ve "keepIds": ["korunacak_id"] kullan! (Çok hızlı ve eksiksiz çalışır.)
- "Özetler" veya "gelen ödevler" denirse "summaries" sekmesini aç; "ödev & sınav" veya "ödev ekle" denirse "assignments" sekmesini aç.
- "Çalışma arkadaşı yönetim" / "ai sohbetler" denirse "aiLogs" (` + '"subTab":"chats"' + `), "dosya ekle" / "videolar" denirse "aiLogs" (` + '"subTab":"videos"' + `) aç.
- "reply" içinde çift tırnak (") yerine tek tırnak (') veya «» kullan.
- Onay gerektiren işlemlerde yanıtında işlemi hazırladığını ve onay kartından uygulayabileceğini söyle.`;

    const result = await callGeminiWithFallback(
      apiKey,
      {
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: 'user', parts: [{ text: String(message) }] }],
        generationConfig: {
          temperature: mode === 'student' ? 0.45 : 0.35,
          responseMimeType: 'application/json',
        },
      },
      mode === 'student' ? 5500 : 8500
    );

    if (!result.ok) {
      return res.status(result.status).json({
        error:
          mode === 'student'
            ? 'Şu an çok yoğunluk var, birazdan tekrar dener misin? Bu arada başka bir Türkçe konusu da seçebilirsin.'
            : result.error,
      });
    }

    const rawText = result.data?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
    const parsed = safeParseModelResponse(rawText);

    const safeActions =
      mode === 'student'
        ? parsed.actions.filter((a: any) =>
            ['navigate', 'open_nearest_homework', 'open_document'].includes(a?.type)
          )
        : parsed.actions;

    let suggestedVideo: { id: string; title: string; url: string } | null = null;
    if (mode === 'student' && parsed.suggestedVideoId) {
      const foundVid = videoDocs.find((d: any) => d.id === parsed.suggestedVideoId);
      if (foundVid && typeof foundVid.url === 'string' && /^https?:\/\//i.test(foundVid.url)) {
        suggestedVideo = {
          id: foundVid.id,
          title: String(foundVid.title || 'Konu Anlatımı'),
          url: foundVid.url,
        };
      }
    }

    return res.status(200).json({
      reply: parsed.reply || 'Hazır!',
      actions: safeActions,
      suggestedVideo,
    });
  } catch {
    return res.status(500).json({
      error: 'Şu an geçici bir sorun oldu. Lütfen birazdan tekrar deneyin.',
    });
  }
}
