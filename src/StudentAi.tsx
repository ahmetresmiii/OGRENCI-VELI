import React, { useState, useRef, useEffect } from 'react';
import { Sparkles, Send, X, GraduationCap, Loader2, MousePointer2, Maximize2, Minimize2, PlayCircle, ExternalLink } from 'lucide-react';

type StudentTab = 'dashboard' | 'documents' | 'assignments' | 'exams' | 'calendar';

interface StudentAssignment {
  id: string;
  title: string;
  dueDate: string;
  description: string;
  status: string;
}

interface StudentDoc {
  id: string;
  title: string;
  category?: string;
  type?: string;
  url?: string;
  teacherNotes?: string;
}

interface StudentAiAction {
  type: 'navigate' | 'open_nearest_homework' | 'open_document';
  tab?: StudentTab;
  assignmentId?: string;
  docId?: string;
}

interface StudentAiProps {
  studentName?: string;
  assignments: StudentAssignment[];
  documents: StudentDoc[];
  onNavigate: (tab: StudentTab) => void;
  onLogChat?: (userText: string, aiReply: string) => void;
}

interface Msg {
  role: 'user' | 'ai';
  text: string;
  suggestedVideo?: { id: string; title: string; url: string } | null;
}

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

function wantsNavigation(text: string): boolean {
  const t = text.toLocaleLowerCase('tr-TR');
  const keywords = [
    'aç', 'ac', 'git', 'göster', 'goster', 'nerede', 'bakalım', 'bakalim',
    'ödevim', 'odevim', 'ödevler', 'odevler', 'en yakın', 'en yakin',
    'doküman', 'dokuman', 'döküman', 'döküma', 'takvim', 'sınavlar', 'sinavlar', 'ana sayfa'
  ];
  return keywords.some(k => t.includes(k));
}

// **kalın**, *italik*, madde işaretleri ve ok işaretlerini temiz ve şık şekilde gösterir
export function renderRichText(text: string): React.ReactNode {
  const lines = String(text || '').split('\n');

  const formatInline = (line: string, keyPrefix: string) => {
    const parts = line.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);
    return parts.map((part, idx) => {
      if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
        return <strong key={`${keyPrefix}-${idx}`} className="font-bold text-white">{part.slice(2, -2)}</strong>;
      }
      if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
        return <em key={`${keyPrefix}-${idx}`} className="italic text-emerald-200">{part.slice(1, -1)}</em>;
      }
      return <React.Fragment key={`${keyPrefix}-${idx}`}>{part}</React.Fragment>;
    });
  };

  return (
    <div className="space-y-1">
      {lines.map((rawLine, i) => {
        const line = rawLine.trim();
        if (!line) return <div key={i} className="h-1" />;
        const bulletMatch = line.match(/^[-*•]\s+(.*)$/);
        if (bulletMatch) {
          return (
            <div key={i} className="flex items-start space-x-1.5 pl-1">
              <span className="text-emerald-400 font-bold leading-relaxed">•</span>
              <span className="leading-relaxed">{formatInline(bulletMatch[1], `l${i}`)}</span>
            </div>
          );
        }
        return (
          <p key={i} className="leading-relaxed">
            {formatInline(rawLine, `l${i}`)}
          </p>
        );
      })}
    </div>
  );
}

export const StudentAi: React.FC<StudentAiProps> = ({
  studentName,
  assignments,
  documents,
  onNavigate,
  onLogChat,
}) => {
  const first = studentName?.split(' ')[0] || 'Merhaba';
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<Msg[]>([
    {
      role: 'ai',
      text: `${first}! **Ödevimi aç** dersen bekleyen en yakın ödevini bulup ilgili dokümanı açabilirim. Takıldığın Türkçe konularında da ipucu veririm!`,
    },
  ]);

  const [cursorVisible, setCursorVisible] = useState(false);
  const [cursorPos, setCursorPos] = useState({ x: 80, y: 80 });
  const [cursorLabel, setCursorLabel] = useState('Çalışma Arkadaşı');
  const [clicking, setClicking] = useState(false);
  const listEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, open]);

  const moveCursorTo = async (el: HTMLElement | null, label: string, clickEffect = true, holdMs = 260) => {
    if (!el) return null;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    await sleep(220);
    const rect = el.getBoundingClientRect();
    setCursorVisible(true);
    setCursorLabel(label);
    setCursorPos({
      x: Math.max(16, Math.min(window.innerWidth - 170, rect.left + rect.width / 2)),
      y: Math.max(16, Math.min(window.innerHeight - 40, rect.top + rect.height / 2)),
    });
    await sleep(600);

    const prevShadow = el.style.boxShadow;
    const prevTransition = el.style.transition;
    el.style.transition = 'box-shadow 0.25s ease';
    el.style.boxShadow = '0 0 0 3px rgba(16, 185, 129, 0.95), 0 0 24px rgba(20, 184, 166, 0.55)';

    if (clickEffect) {
      setClicking(true);
      await sleep(170);
      setClicking(false);
    }

    await sleep(holdMs);
    el.style.boxShadow = prevShadow;
    el.style.transition = prevTransition;
    return el;
  };

  const pendingAssignments = assignments
    .filter(a => {
      const st = String(a?.status || '').trim().toLocaleLowerCase('tr-TR');
      return st !== 'tamamlandı' && st !== 'tamamlandi';
    })
    .sort((a, b) => (a.dueDate || '9999-99-99').localeCompare(b.dueDate || '9999-99-99'));

  const openDocumentCard = async (docId: string) => {
    const tabEl = document.querySelector('[data-ai-stab="documents"]') as HTMLElement | null;
    await moveCursorTo(tabEl, 'Dokümanlar açılıyor...', true);
    onNavigate('documents');
    await sleep(350);

    const cardEl = document.querySelector(`[data-ai-doc="${docId}"]`) as HTMLElement | null;
    if (!cardEl) return;
    await moveCursorTo(cardEl, 'Doküman bulundu ✨', false, 450);

    const openBtn = cardEl.querySelector('a') as HTMLAnchorElement | null;
    if (openBtn) {
      await moveCursorTo(openBtn, 'Açılıyor...', true, 300);
      openBtn.click();
    }
  };

  const runActions = async (actions: StudentAiAction[]) => {
    if (!actions.length) return;
    for (const act of actions) {
      if (act.type === 'navigate' && act.tab) {
        const tabEl = document.querySelector(`[data-ai-stab="${act.tab}"]`) as HTMLElement | null;
        await moveCursorTo(tabEl, 'Açılıyor...', true);
        onNavigate(act.tab);
        await sleep(300);
      }

      if (act.type === 'open_nearest_homework') {
        if (pendingAssignments.length === 0) continue;
        const validTarget = pendingAssignments.find(a => a.id === act.assignmentId) || pendingAssignments[0];

        const tabEl = document.querySelector('[data-ai-stab="assignments"]') as HTMLElement | null;
        await moveCursorTo(tabEl, 'Ödevler açılıyor...', true);
        onNavigate('assignments');
        await sleep(300);

        const hwEl = document.querySelector(`[data-ai-homework="${validTarget.id}"]`) as HTMLElement | null;
        await moveCursorTo(hwEl, 'En yakın ödevin ✨', false, 1400);

        if (act.docId) {
          await openDocumentCard(act.docId);
        }
      }

      if (act.type === 'open_document' && act.docId) {
        await openDocumentCard(act.docId);
      }
    }
    setCursorVisible(false);
  };

  const handleSend = async (customText?: string) => {
    const text = (customText ?? input).trim();
    if (!text || loading) return;
    if (!customText) setInput('');
    setMessages(prev => [...prev, { role: 'user', text }]);
    setLoading(true);

    try {
      const res = await fetch('/api/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: text,
          mode: 'student',
          currentDate: new Date().toISOString().slice(0, 10),
          assignments: pendingAssignments.map(a => ({
            id: a.id,
            title: a.title,
            dueDate: a.dueDate,
            description: a.description,
            status: a.status,
          })),
          documents: documents.map(d => ({
            id: d.id,
            title: d.title,
            category: d.category,
            type: d.type,
            url: d.url,
            teacherNotes: d.teacherNotes,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        const t = text.toLocaleLowerCase('tr-TR');
        const fallbackTab: StudentTab | null =
          t.includes('doküm') || t.includes('döküm') || t.includes('dokum') ? 'documents' :
          t.includes('ödev') || t.includes('odev') ? 'assignments' :
          t.includes('takvim') ? 'calendar' :
          t.includes('sınav') || t.includes('sinav') ? 'exams' :
          t.includes('ana sayfa') || t.includes('anasayfa') ? 'dashboard' : null;

        if (fallbackTab && wantsNavigation(text)) {
          const replyText = 'Şu an biraz yoğunum ama istediğin sekmeyi hemen senin için açıyorum!';
          setMessages(prev => [...prev, { role: 'ai', text: replyText }]);
          onLogChat?.(text, replyText);
          await runActions([{ type: 'navigate', tab: fallbackTab }]);
        } else {
          const replyText = 'Bunu şu an geçici yoğunluk nedeniyle yapamıyorum. İstersen birazdan tekrar dene; bu arada bana başka bir Türkçe konusu yazabilirsin!';
          setMessages(prev => [...prev, { role: 'ai', text: replyText }]);
          onLogChat?.(text, replyText);
        }
      } else {
        const replyText = data.reply || 'Hazır!';
        setMessages(prev => [...prev, { role: 'ai', text: replyText, suggestedVideo: data.suggestedVideo || null }]);
        onLogChat?.(text, replyText);
        if (wantsNavigation(text) && Array.isArray(data.actions) && data.actions.length > 0) {
          await runActions(data.actions);
        }
      }
    } catch {
      const replyText = 'Bunu şu an yapamıyorum, küçük bir bağlantı sorunu oldu. İstersen birazdan tekrar dene!';
      setMessages(prev => [...prev, { role: 'ai', text: replyText }]);
      onLogChat?.(text, replyText);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {cursorVisible && (
        <div
          className="fixed z-[9999] pointer-events-none transition-all duration-500 ease-out"
          style={{ left: cursorPos.x, top: cursorPos.y }}
        >
          <div className="relative flex items-start">
            {clicking && (
              <span className="absolute -left-3 -top-3 w-8 h-8 rounded-full border-2 border-emerald-400 animate-ping" />
            )}
            <MousePointer2
              className={`h-6 w-6 text-emerald-400 drop-shadow-[0_0_8px_rgba(16,185,129,0.95)] fill-teal-600 transition-transform ${
                clicking ? 'scale-75' : 'scale-100'
              }`}
            />
            <span className="ml-1 mt-3 px-2.5 py-0.5 rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 text-[10px] font-bold shadow-lg whitespace-nowrap flex items-center space-x-1">
              <Sparkles className="h-2.5 w-2.5" />
              <span>{cursorLabel}</span>
            </span>
          </div>
        </div>
      )}

      {!open && (
        <button
          onClick={() => setOpen(true)}
          className="fixed bottom-5 right-5 z-[9990] bg-gradient-to-r from-emerald-500 to-teal-500 hover:brightness-110 text-white font-bold px-4 py-3 rounded-2xl shadow-2xl flex items-center space-x-2 text-xs cursor-pointer transition-transform hover:scale-105 border border-white/20"
        >
          <Sparkles className="h-4 w-4" />
          <span>Çalışma Arkadaşı</span>
        </button>
      )}

      {open && (
        <div className={`fixed bottom-5 right-5 z-[9990] transition-all duration-200 max-w-[calc(100vw-24px)] max-h-[calc(100vh-40px)] bg-slate-950/95 border border-emerald-500/40 rounded-2xl shadow-2xl flex flex-col overflow-hidden backdrop-blur-xl ${expanded ? "w-[720px] h-[82vh]" : "w-[340px] h-[440px]"}`}>
          <div className="p-3 bg-gradient-to-r from-slate-900 to-emerald-950/80 border-b border-slate-700/60 flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-500 flex items-center justify-center text-white shadow">
                <GraduationCap className="h-4 w-4" />
              </div>
              <div>
                <p className="text-xs font-bold text-white leading-tight">DersLink Çalışma Arkadaşı</p>
                <p className="text-[10px] text-emerald-300">Canlı imleç • Ödev & ipucu</p>
              </div>
            </div>
            <div className="flex items-center space-x-1">
              <button
                onClick={() => setExpanded(prev => !prev)}
                className="text-slate-400 hover:text-emerald-300 p-1 cursor-pointer"
                title={expanded ? 'Küçült' : 'Büyüt'}
              >
                {expanded ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
              </button>
              <button onClick={() => setOpen(false)} className="text-slate-400 hover:text-white p-1 cursor-pointer" title="Kapat">
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-2.5 text-xs">
            {messages.map((m, i) => (
              <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`max-w-[85%] px-3 py-2 rounded-xl ${
                    m.role === 'user'
                      ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 font-medium whitespace-pre-wrap'
                      : 'bg-slate-900 border border-slate-700/70 text-slate-100'
                  }`}
                >
                  {m.role === 'ai' ? renderRichText(m.text) : m.text}
                  {m.role === 'ai' && m.suggestedVideo && /^https?:\/\//i.test(m.suggestedVideo.url) && (
                    <a
                      href={m.suggestedVideo.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-2.5 flex items-center justify-between gap-2 bg-gradient-to-r from-amber-500/20 to-orange-500/20 hover:from-amber-500/30 hover:to-orange-500/30 border border-amber-500/50 rounded-xl px-3 py-2 text-amber-300 transition-all group"
                    >
                      <span className="flex items-center space-x-2 min-w-0">
                        <PlayCircle className="h-4 w-4 text-amber-400 shrink-0" />
                        <span className="flex flex-col min-w-0">
                          <span className="text-[11px] font-bold text-white leading-tight">Konu Anlatımını Aç</span>
                          <span className="text-[10px] text-amber-300/90 truncate">{m.suggestedVideo.title}</span>
                        </span>
                      </span>
                      <ExternalLink className="h-3.5 w-3.5 text-amber-400 shrink-0 group-hover:translate-x-0.5 transition-transform" />
                    </a>
                  )}
                </div>
              </div>
            ))}
            {loading && (
              <div className="flex justify-start">
                <div className="bg-slate-900 border border-slate-700/70 text-emerald-300 px-3 py-2 rounded-xl flex items-center space-x-2">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Bakıyorum...</span>
                </div>
              </div>
            )}
            <div ref={listEndRef} />
          </div>

          <div className="px-3 pb-2 flex flex-wrap gap-1.5">
            <button
              onClick={() => handleSend('Ödevimi aç ve ilgili doküman varsa aç')}
              disabled={loading}
              className="text-[10px] bg-slate-900 hover:bg-slate-800 border border-emerald-500/40 text-emerald-300 px-2 py-1 rounded-lg cursor-pointer font-semibold"
            >
              Ödevimi aç
            </button>
            <button
              onClick={() => handleSend('Fiilimsileri kısaca anlatıp 1 kolay örnek sorar mısın?')}
              disabled={loading}
              className="text-[10px] bg-slate-900 hover:bg-slate-800 border border-teal-500/30 text-teal-300 px-2 py-1 rounded-lg cursor-pointer"
            >
              Fiilimsiler ipucu
            </button>
            <button
              onClick={() => handleSend('Takvimimi aç')}
              disabled={loading}
              className="text-[10px] bg-slate-900 hover:bg-slate-800 border border-slate-600 text-slate-300 px-2 py-1 rounded-lg cursor-pointer"
            >
              Takvim
            </button>
          </div>

          <form
            onSubmit={e => {
              e.preventDefault();
              handleSend();
            }}
            className="p-2.5 border-t border-slate-800 flex items-center space-x-2 bg-slate-950"
          >
            <input
              type="text"
              value={input}
              onChange={e => setInput(e.target.value)}
              placeholder="Örn: Ödevimi aç / Sıfat nedir?"
              className="flex-1 bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="bg-gradient-to-r from-emerald-500 to-teal-500 disabled:opacity-40 text-white p-2 rounded-xl cursor-pointer"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      )}
    </>
  );
};
