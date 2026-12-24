// Dosya yolu: GitHub'da ana dizinde "api/ai.ts"
// Vercel -> Settings -> Environment Variables içinde GEMINI_API_KEY tanımlı olmalıdır.

const MODELS = [
  'gemini-3.1-flash-lite',
  'gemini-3.5-flash-lite',
  'gemini-3.6-flash',
  'gemini-3.8-flash',
];

async function callGeminiWithFallback(apiKey: string, payload: any) {
  let lastError = 'Sunucu şu an yoğun.';
  let lastStatus = 503;

  for (const model of MODELS) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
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
      const data = await res.json();
      if (res.ok) return { ok: true, data, status: 200, model };

      const msg = String(data?.error?.message || '');
      lastError = msg || lastError;
      lastStatus = res.status;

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
      clearTimeout(timer);
      lastError = e?.name === 'AbortError' ? 'Zaman aşımı' : (e?.message || lastError);
    }
  }
  return { ok: false, error: lastError, status: lastStatus };
}

function safeParseModelResponse(rawText: string): { reply: string; actions: any[]; suggestedVideoId?: string } {
  const cleaned = String(rawText || '').trim();
  try {
    const parsed = JSON.parse(cleaned);
    return {
      reply: String(parsed?.reply || ''),
      actions: Array.isArray(parsed?.actions) ? parsed.actions : [],
      suggestedVideoId: parsed?.suggestedVideoId ? String(parsed.suggestedVideoId) : undefined,
    };
  } catch {
    const replyMatch = cleaned.match(/"reply"\s*:\s*"([\s\S]*?)"\s*(?:,\s*"(?:actions|suggestedVideoId)"|\})/);
    if (replyMatch && replyMatch[1]) {
      const unescaped = replyMatch[1]
        .replace(/\\n/g, '\n')
        .replace(/\\"/g, '"')
        .replace(/\\\\/g, '\\')
        .replace(/\\t/g, '  ');
      return { reply: unescaped, actions: [] };
    }
    const stripped = cleaned
      .replace(/^\s*\{\s*"reply"\s*:\s*"?/i, '')
      .replace(/"?\s*,\s*"(?:actions|suggestedVideoId)"\s*:[\s\S]*$/i, '')
      .replace(/\}\s*$/, '')
      .replace(/\\n/g, '\n')
      .replace(/\\"/g, '"');
    return { reply: stripped.trim(), actions: [] };
  }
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
      categories = [],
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
Mevcut tüm dokümanlar (JSON): ${JSON.stringify(documents.map((d: any) => ({ id: d.id, title: d.title, category: d.category, type: d.type })))}
Konu anlatımı videoları (JSON): ${JSON.stringify(videoDocs.map((d: any) => ({ id: d.id, title: d.title, category: d.category, notes: d.teacherNotes })))}

YALNIZCA geçerli bir JSON nesnesi döndür. Şema:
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
   - Konuyu "reply" içinde sade ve örnekli şekilde mutlaka anlat.
   - "suggestedVideoId" alanına o videonun "id" değerini yaz (sohbetin altında 'Konu Anlatımını Aç' kartı çıkacak).
   - Öğrenci sekme açmanı istemediyse "actions" boş [] kalsın!
3. Konu tanımı/genel bilgi sorulursa doğrudan sade ve 2-3 örnekle anlat; ödev/test şıklarında ise doğrudan cevap yerine ipucu ver.
4. Yalnızca öğrenci açıkça "ödevimi aç", "en yakın ödevim", "dokümanları aç", "takvime git", "sınavları göster" gibi bir gezinme/açma isteği yazdıysa ilgili action'ı ekle.
5. Bekleyen ödev yoksa ve öğrenci ödevini açmanı isterse "actions" boş [] döndür ve tüm ödevlerini tamamladığını kutla.
6. Kesinlikle yönetici/öğretmen işlemi veya veri değiştirme komutu üretme.`
        : `Sen "DersLink AI", bir Türkçe öğretmeninin yönetim panelinde çalışan, ekranda kendi imleciyle sekmeleri açıp formları doldurabilen akıllı bir asistansın.

Bugünün tarihi: ${currentDate || new Date().toISOString().slice(0, 10)}
Şu anki sekme: ${currentTab}
Mevcut öğrenciler (yalnızca ad): ${Array.isArray(students) && students.length ? students.join(', ') : 'yok'}
Mevcut kategoriler: ${Array.isArray(categories) && categories.length ? categories.join(', ') : 'Genel'}
Mevcut DOKÜMANLAR (video hariç, JSON): ${JSON.stringify(nonVideoDocs.slice(0, 120).map((d: any) => ({ id: d.id, title: d.title, category: d.category, type: d.type, url: d.url, targetStudentIds: d.targetStudentIds || [] })))}
Toplam doküman sayısı (video hariç): ${nonVideoDocs.length}

YALNIZCA geçerli bir JSON nesnesi döndür. Şema:
{
  "reply": "Öğretmene kısa, net, samimi Türkçe yanıt",
  "actions": [
    { "type": "navigate", "tab": "dashboard" | "students" | "parents" | "documents" | "assignments" | "summaries" | "calendar" | "aiLogs" },
    { "type": "create_documents", "items": [ { "title": "Başlık", "category": "Kategori", "docType": "pdf" | "google-doc" | "note", "url": "https://... veya boş", "teacherNotes": "Öğretmen notu / içerik", "studentNames": ["all veya öğrenci adı"] } ] },
    { "type": "update_documents", "items": [ { "docId": "doküman id", "title": "yeni başlık (opsiyonel)", "category": "yeni kategori (opsiyonel)", "teacherNotes": "yeni not (opsiyonel)", "url": "yeni link (opsiyonel)", "studentNames": ["all veya öğrenci adları (opsiyonel)"] } ] },
    { "type": "delete_documents", "scope": "all" | "ids", "docIds": ["doküman id listesi"], "reason": "kısa açıklama" },
    { "type": "create_categories", "categories": ["Yeni Kategori 1", "Yeni Kategori 2"] },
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
- Yalnızca sohbet veya Türkçe soru çözümü istendiyse "actions" dizisini boş [] bırak.
Doküman yönetimi kuralları:
- Öğretmen tekli veya toplu doküman ekleme isterse "create_documents" kullan (ister 1 tane, ister 20 tane).
- Kategori değiştirme, başlık/not düzenleme veya belirli öğrencilere toplu atama isterse "update_documents" kullan (yalnızca değişen alanları koy).
- "Bütün dokümanları sil" / "tüm dokümanları temizle" derse { "type": "delete_documents", "scope": "all", "docIds": [], "reason": "Tüm dokümanlar silinecek (videolar korunur)" } döndür.
- Belirli doküman(lar)ı veya bir kategorideki dokümanları silmek isterse mevcut doküman id'lerini bulup "scope": "ids" ve "docIds": [...] döndür.
- Yeni kategori(ler) eklemek isterse "create_categories" kullan.
- Doküman işlemlerinde arayüz öğretmenden son onayı (Onayla butonu) alacak; bu yüzden yanıtında işlemi hazırladığını ve onay beklediğini belirt.
- Konu anlatım videoları ayrı yönetilir; aksi açıkça söylenmedikçe doküman silme/güncelleme işlemleri yalnızca video olmayan dokümanları etkiler.`;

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
    const parsed = safeParseModelResponse(rawText);

    const safeActions =
      mode === 'student'
        ? parsed.actions.filter((a: any) =>
            ['navigate', 'open_nearest_homework', 'open_document'].includes(a?.type)
          )
        : parsed.actions;

    // Eşleşen video varsa doğrudan sunucudan title ve url ile döndür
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
