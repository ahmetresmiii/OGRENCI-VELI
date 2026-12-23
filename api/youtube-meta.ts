// api/youtube-meta.ts
// YouTube linklerinden (Herkese Açık ve Liste Dışı) başlık ve otomatik Türkçe anahtar kelime çıkarır.
// Ekstra npm paketi veya YouTube API anahtarı gerektirmez.

const STOP_WORDS = new Set([
  've', 'veya', 'ile', 'de', 'da', 'ki', 'mi', 'mu', 'mı', 'mü',
  'bir', 'bu', 'şu', 'o', 'için', 'gibi', 'kadar', 'göre', 'en',
  'konu', 'anlatımı', 'anlatimi', 'anlatım', 'anlatim', 'ders', 'dersi',
  'video', 'videosu', 'türkçe', 'turkce', 'full', 'tek', 'parça', 'parca',
  'bolum', 'bölüm', 'part', 'hd', 'mp4', 'yeni', 'güncel', 'guncel',
  'sınıf', 'sinif', 'lgs', 'tyt', 'ayt', 'kpss', 'pdf', 'özet', 'ozet',
  'test', 'soru', 'çözümü', 'cozumu', 'çözüm', 'cozum', 'genel', 'tekrar'
]);

function extractYouTubeId(rawUrl: string): string | null {
  try {
    const u = new URL(rawUrl.trim());
    const host = u.hostname.replace(/^www\./, '').toLowerCase();
    if (host === 'youtu.be') {
      const id = u.pathname.replace(/^\//, '').split('/')[0];
      return id && id.length >= 6 ? id : null;
    }
    if (host.includes('youtube.com')) {
      const v = u.searchParams.get('v');
      if (v) return v;
      const m = u.pathname.match(/\/(shorts|embed|live)\/([^/?#]+)/);
      if (m && m[2]) return m[2];
    }
    return null;
  } catch {
    return null;
  }
}

function cleanVideoTitle(rawTitle: string): string {
  return rawTitle
    .replace(/\.(mp4|mov|webm|mkv|avi)$/i, '')
    .replace(/[_|]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function buildKeywordsFromTitle(title: string): string {
  const cleaned = cleanVideoTitle(title)
    .toLowerCase()
    .replace(/[.,!?;:()\[\]{}"'«»/\\-]+/g, ' ');

  const tokens = cleaned
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 3 && !/^\d+$/.test(t) && !STOP_WORDS.has(t));

  const keywords: string[] = [];
  const addUnique = (val: string) => {
    const v = val.trim();
    if (v && !keywords.includes(v)) keywords.push(v);
  };

  // Konu adını (stop word'ler temizlenmiş öbek olarak) ilk sıraya ekle
  const topicPhrase = tokens.join(' ');
  if (topicPhrase) addUnique(topicPhrase);

  for (const t of tokens) {
    addUnique(t);
    // Yaygın Türkçe çoğul/iyelik ekleri için kök benzeri kısa varyant
    if (t.endsWith('ler') || t.endsWith('lar')) {
      const stem = t.slice(0, -3);
      if (stem.length >= 3) addUnique(stem);
    }
  }

  return keywords.slice(0, 8).join(', ') || cleanVideoTitle(title).toLowerCase();
}

async function fetchYouTubeTitle(videoId: string): Promise<string | null> {
  const watchUrl = `https://www.youtube.com/watch?v=${videoId}`;

  // 1) YouTube oEmbed (API key gerektirmez, Liste Dışı videolarda da çalışır)
  try {
    const oembedRes = await fetch(
      `https://www.youtube.com/oembed?url=${encodeURIComponent(watchUrl)}&format=json`,
      { signal: AbortSignal.timeout(5000) }
    );
    if (oembedRes.ok) {
      const data: any = await oembedRes.json();
      if (data?.title) return String(data.title);
    }
  } catch {
    // Fallback'e geç
  }

  // 2) HTML <title> veya og:title fallback
  try {
    const pageRes = await fetch(watchUrl, {
      headers: { 'User-Agent': 'Mozilla/5.0' },
      signal: AbortSignal.timeout(5000)
    });
    if (pageRes.ok) {
      const html = await pageRes.text();
      const ogMatch = html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i);
      if (ogMatch && ogMatch[1]) return ogMatch[1];
      const titleMatch = html.match(/<title>([^<]+)<\/title>/i);
      if (titleMatch && titleMatch[1]) {
        return titleMatch[1].replace(/\s*-\s*YouTube\s*$/i, '').trim();
      }
    }
  } catch {
    // Yoksay
  }

  return null;
}

export default async function handler(req: any, res: any) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Yalnızca POST desteklenir.' });
  }

  const rawUrls: string[] = Array.isArray(req.body?.urls) ? req.body.urls : [];
  if (rawUrls.length === 0) {
    return res.status(400).json({ error: 'En az bir YouTube bağlantısı gönderin.' });
  }

  // Yinelenenleri temizle, tek seferde maksimum 60 link işle
  const uniqueUrls = Array.from(
    new Set(rawUrls.map((u) => String(u || '').trim()).filter(Boolean))
  ).slice(0, 60);

  const items = await Promise.all(
    uniqueUrls.map(async (rawUrl) => {
      const videoId = extractYouTubeId(rawUrl);
      if (!videoId) {
        return {
          url: rawUrl,
          videoId: null,
          title: '',
          keywords: '',
          error: 'Geçerli bir YouTube bağlantısı değil.'
        };
      }

      const normalizedUrl = `https://www.youtube.com/watch?v=${videoId}`;
      const fetchedTitle = await fetchYouTubeTitle(videoId);
      if (!fetchedTitle) {
        return {
          url: normalizedUrl,
          videoId,
          title: '',
          keywords: '',
          error: 'Başlık alınamadı (video gizli olabilir; Liste Dışı veya Herkese Açık yapın).'
        };
      }

      const title = cleanVideoTitle(fetchedTitle);
      const keywords = buildKeywordsFromTitle(title);
      return {
        url: normalizedUrl,
        videoId,
        title,
        keywords,
        error: null
      };
    })
  );

  return res.status(200).json({ items });
}
