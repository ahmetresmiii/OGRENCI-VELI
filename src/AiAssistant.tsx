import React, { useState, useRef, useEffect } from 'react';
import { Sparkles, Send, X, Bot, Loader2, MousePointer2 } from 'lucide-react';

type TeacherTab = 'dashboard' | 'students' | 'parents' | 'documents' | 'assignments' | 'summaries' | 'calendar' | 'aiLogs';

export interface DocCreateItem {
  title: string;
  category?: string;
  docType?: 'pdf' | 'google-doc' | 'note';
  url?: string;
  teacherNotes?: string;
  studentNames?: string[];
}

export interface DocUpdateItem {
  docId: string;
  title?: string;
  category?: string;
  teacherNotes?: string;
  url?: string;
  studentNames?: string[];
}

export interface AiDocInfo {
  id: string;
  title: string;
  category?: string;
  type?: string;
  url?: string;
  teacherNotes?: string;
  targetStudentIds?: string[];
}

export interface AiAction {
  type:
    | 'navigate'
    | 'fill_assignment'
    | 'fill_event'
    | 'fill_student'
    | 'fill_parent'
    | 'fill_exam'
    | 'create_documents'
    | 'update_documents'
    | 'delete_documents'
    | 'create_categories';
  tab?: TeacherTab;
  studentName?: string;
  name?: string;
  username?: string;
  password?: string;
  title?: string;
  dueDate?: string;
  date?: string;
  time?: string;
  description?: string;
  category?: string;
  url?: string;
  items?: any[];
  scope?: 'all' | 'ids';
  docIds?: string[];
  reason?: string;
  categories?: string[];
}

interface AiAssistantProps {
  students: { id: string; name: string }[];
  documents: AiDocInfo[];
  categories: string[];
  currentTab: TeacherTab;
  onNavigate: (tab: TeacherTab) => void;
  onFillAssignment: (data: { studentId: string; title: string; dueDate: string; description: string }) => void;
  onFillEvent: (data: { studentId: string; title: string; date: string; time: string; description: string }) => void;
  onFillStudent: (data: { name: string; username: string; password: string }) => void;
  onFillParent: (data: { name: string; username: string; password: string; linkedStudentIds: string[] }) => void;
  onFillExam: (data: { title: string; category: string; url: string }) => void;
  onCreateDocuments: (items: Array<{
    title: string;
    category: string;
    type: 'pdf' | 'google-doc' | 'note';
    url: string;
    teacherNotes: string;
    targetStudentIds: string[];
  }>) => Promise<number>;
  onUpdateDocuments: (items: Array<{
    docId: string;
    title?: string;
    category?: string;
    teacherNotes?: string;
    url?: string;
    targetStudentIds?: string[];
  }>) => Promise<number>;
  onDeleteDocuments: (docIds: string[]) => Promise<number>;
  onCreateCategories: (names: string[]) => Promise<number>;
}

interface Msg {
  role: 'user' | 'ai';
  text: string;
}

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

function resolveStudentId(name: string | undefined, students: { id: string; name: string }[]): string {
  if (!name || name.toLowerCase() === 'all' || name.toLowerCase().includes('tüm')) return 'all';
  const target = name.trim().toLowerCase();
  const exact = students.find(s => s.name.toLowerCase() === target);
  if (exact) return exact.id;
  const partial = students.find(s => s.name.toLowerCase().includes(target) || target.includes(s.name.toLowerCase()));
  return partial ? partial.id : 'all';
}

export const AiAssistant: React.FC<AiAssistantProps> = ({
  students,
  documents,
  categories,
  currentTab,
  onNavigate,
  onFillAssignment,
  onFillEvent,
  onFillStudent,
  onFillParent,
  onFillExam,
  onCreateDocuments,
  onUpdateDocuments,
  onDeleteDocuments,
  onCreateCategories,
}) => {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<Msg[]>([
    {
      role: 'ai',
      text: 'Merhaba! Sekmeleri açabilir, ödev/ders/öğrenci/veli/sınav formlarını doldurabilir; ayrıca tekli veya toplu doküman ekleme, düzenleme, kategori oluşturma ve silme işlemlerini onayınızla yapabilirim.',
    },
  ]);

  const [cursorVisible, setCursorVisible] = useState(false);
  const [cursorPos, setCursorPos] = useState({ x: 80, y: 80 });
  const [cursorLabel, setCursorLabel] = useState('DersLink AI');
  const [clicking, setClicking] = useState(false);
  const [pendingDocActions, setPendingDocActions] = useState<AiAction[]>([]);
  const [applyingDocs, setApplyingDocs] = useState(false);
  const listEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, open]);

  const moveCursorTo = async (selector: string, label: string, clickEffect = true) => {
    const el = document.querySelector(selector) as HTMLElement | null;
    if (!el) return null;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    await sleep(200);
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
    el.style.boxShadow = '0 0 0 3px rgba(245, 158, 11, 0.9), 0 0 24px rgba(168, 85, 247, 0.55)';

    if (clickEffect) {
      setClicking(true);
      await sleep(170);
      setClicking(false);
    }

    await sleep(230);
    el.style.boxShadow = prevShadow;
    el.style.transition = prevTransition;
    return el;
  };

  const runActions = async (actions: AiAction[]) => {
    if (!actions.length) return;
    for (const act of actions) {
      if (act.type === 'navigate' && act.tab) {
        await moveCursorTo(`[data-ai-tab="${act.tab}"]`, 'Sekme açılıyor...', true);
        onNavigate(act.tab);
        await sleep(300);
      }

      if (act.type === 'fill_assignment') {
        onNavigate('assignments');
        await sleep(250);
        const sid = resolveStudentId(act.studentName, students);
        await moveCursorTo('[data-ai-field="assign-student"]', 'Öğrenci seçiliyor...', true);
        onFillAssignment({ studentId: sid, title: '', dueDate: act.dueDate || '', description: '' });
        await sleep(180);

        await moveCursorTo('[data-ai-field="assign-title"]', 'Başlık yazılıyor...', true);
        onFillAssignment({ studentId: sid, title: act.title || '', dueDate: act.dueDate || '', description: '' });
        await sleep(180);

        if (act.dueDate) {
          await moveCursorTo('[data-ai-field="assign-date"]', 'Tarih giriliyor...', true);
        }

        await moveCursorTo('[data-ai-field="assign-desc"]', 'Talimat / sorular yazılıyor...', true);
        onFillAssignment({ studentId: sid, title: act.title || '', dueDate: act.dueDate || '', description: act.description || '' });
        await sleep(250);

        await moveCursorTo('[data-ai-submit="assign"]', 'Onayınız bekleniyor ✨', false);
        await sleep(1600);
      }

      if (act.type === 'fill_event') {
        onNavigate('calendar');
        await sleep(250);
        const sid = resolveStudentId(act.studentName, students);
        await moveCursorTo('[data-ai-field="cal-title"]', 'Ders adı yazılıyor...', true);
        onFillEvent({ studentId: sid, title: act.title || '', date: act.date || '', time: act.time || '19:00', description: '' });
        await sleep(180);

        await moveCursorTo('[data-ai-field="cal-date"]', 'Tarih & saat giriliyor...', true);
        await moveCursorTo('[data-ai-field="cal-desc"]', 'Detay yazılıyor...', true);
        onFillEvent({ studentId: sid, title: act.title || '', date: act.date || '', time: act.time || '19:00', description: act.description || '' });
        await sleep(250);

        await moveCursorTo('[data-ai-submit="cal"]', 'Onayınız bekleniyor ✨', false);
        await sleep(1600);
      }

      if (act.type === 'fill_student') {
        onNavigate('students');
        await sleep(250);
        await moveCursorTo('[data-ai-field="student-name"]', 'Ad soyad yazılıyor...', true);
        onFillStudent({ name: act.name || '', username: '', password: '' });
        await sleep(180);

        await moveCursorTo('[data-ai-field="student-user"]', 'Kullanıcı adı yazılıyor...', true);
        onFillStudent({ name: act.name || '', username: act.username || '', password: '' });
        await sleep(180);

        await moveCursorTo('[data-ai-field="student-pass"]', 'Şifre yazılıyor...', true);
        onFillStudent({ name: act.name || '', username: act.username || '', password: act.password || '' });
        await sleep(250);

        await moveCursorTo('[data-ai-submit="student"]', 'Onayınız bekleniyor ✨', false);
        await sleep(1600);
      }

      if (act.type === 'fill_parent') {
        onNavigate('parents');
        await sleep(250);
        const sid = resolveStudentId(act.studentName, students);
        const linked = sid !== 'all' ? [sid] : [];

        await moveCursorTo('[data-ai-field="parent-name"]', 'Veli adı yazılıyor...', true);
        onFillParent({ name: act.name || '', username: '', password: '', linkedStudentIds: [] });
        await sleep(180);

        await moveCursorTo('[data-ai-field="parent-user"]', 'Kullanıcı adı yazılıyor...', true);
        onFillParent({ name: act.name || '', username: act.username || '', password: '', linkedStudentIds: [] });
        await sleep(180);

        await moveCursorTo('[data-ai-field="parent-pass"]', 'Şifre yazılıyor...', true);
        onFillParent({ name: act.name || '', username: act.username || '', password: act.password || '', linkedStudentIds: linked });
        await sleep(250);

        await moveCursorTo('[data-ai-submit="parent"]', 'Onayınız bekleniyor ✨', false);
        await sleep(1600);
      }

      if (act.type === 'fill_exam') {
        onNavigate('assignments');
        await sleep(250);
        await moveCursorTo('[data-ai-field="exam-title"]', 'Sınav adı yazılıyor...', true);
        onFillExam({ title: act.title || '', category: act.category || 'Genel Deneme Sınavı', url: '' });
        await sleep(180);

        await moveCursorTo('[data-ai-field="exam-url"]', 'Link ekleniyor...', true);
        onFillExam({ title: act.title || '', category: act.category || 'Genel Deneme Sınavı', url: act.url || '' });
        await sleep(250);

        await moveCursorTo('[data-ai-submit="exam"]', 'Onayınız bekleniyor ✨', false);
        await sleep(1600);
      }
      if (
        act.type === 'create_documents' ||
        act.type === 'update_documents' ||
        act.type === 'delete_documents' ||
        act.type === 'create_categories'
      ) {
        await moveCursorTo('[data-ai-tab="documents"]', 'Dokümanlar açılıyor...', true);
        onNavigate('documents');
        await sleep(250);
        setPendingDocActions(prev => [...prev, act]);
      }
    }
    setCursorVisible(false);
  };

  const resolveStudentIdList = (names?: string[]): string[] => {
    if (!Array.isArray(names) || names.length === 0) return [];
    const hasAll = names.some(n => {
      const l = String(n || '').toLowerCase();
      return l === 'all' || l.includes('tüm') || l.includes('herkes');
    });
    if (hasAll) return [];
    const ids: string[] = [];
    for (const nm of names) {
      const sid = resolveStudentId(nm, students);
      if (sid !== 'all' && !ids.includes(sid)) ids.push(sid);
    }
    return ids;
  };

  const nonVideoDocs = documents.filter(d => String(d.type || '').toLowerCase() !== 'video');

  const getDeleteTargets = (act: AiAction) => {
    if (act.scope === 'all') return nonVideoDocs;
    const ids = new Set(Array.isArray(act.docIds) ? act.docIds : []);
    return nonVideoDocs.filter(d => ids.has(d.id));
  };

  const executePendingDocActions = async () => {
    if (applyingDocs || pendingDocActions.length === 0) return;
    setApplyingDocs(true);
    const reports: string[] = [];

    try {
      for (const act of pendingDocActions) {
        if (act.type === 'create_categories' && Array.isArray(act.categories)) {
          const added = await onCreateCategories(act.categories.map(c => String(c || '').trim()).filter(Boolean));
          reports.push(`✅ ${added} yeni kategori eklendi.`);
        }

        if (act.type === 'create_documents' && Array.isArray(act.items)) {
          const payload = act.items
            .map((it: DocCreateItem) => ({
              title: String(it.title || '').trim(),
              category: String(it.category || categories[0] || 'Genel').trim(),
              type: (it.docType === 'pdf' || it.docType === 'google-doc' || it.docType === 'note' ? it.docType : 'note') as 'pdf' | 'google-doc' | 'note',
              url: String(it.url || '').trim(),
              teacherNotes: String(it.teacherNotes || '').trim(),
              targetStudentIds: resolveStudentIdList(it.studentNames),
            }))
            .filter(it => it.title);
          const added = await onCreateDocuments(payload);
          reports.push(`✅ ${added} doküman eklendi.`);
        }

        if (act.type === 'update_documents' && Array.isArray(act.items)) {
          const payload = act.items
            .map((it: DocUpdateItem) => ({
              docId: String(it.docId || '').trim(),
              ...(it.title !== undefined ? { title: String(it.title).trim() } : {}),
              ...(it.category !== undefined ? { category: String(it.category).trim() } : {}),
              ...(it.teacherNotes !== undefined ? { teacherNotes: String(it.teacherNotes).trim() } : {}),
              ...(it.url !== undefined ? { url: String(it.url).trim() } : {}),
              ...(Array.isArray(it.studentNames) ? { targetStudentIds: resolveStudentIdList(it.studentNames) } : {}),
            }))
            .filter(it => it.docId);
          const updated = await onUpdateDocuments(payload);
          reports.push(`✅ ${updated} doküman güncellendi.`);
        }

        if (act.type === 'delete_documents') {
          const targets = getDeleteTargets(act);
          const deleted = await onDeleteDocuments(targets.map(t => t.id));
          reports.push(`🗑️ ${deleted} doküman silindi (videolar korundu).`);
        }
      }

      setPendingDocActions([]);
      setMessages(prev => [
        ...prev,
        { role: 'ai', text: reports.length ? reports.join('\n') : 'İşlem tamamlandı.' },
      ]);
    } catch (err: any) {
      setMessages(prev => [
        ...prev,
        { role: 'ai', text: `Hata: ${err?.message || 'Doküman işlemi tamamlanamadı.'}` },
      ]);
    } finally {
      setApplyingDocs(false);
    }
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
          students: students.map(s => s.name),
          documents: nonVideoDocs.map(d => ({
            id: d.id,
            title: d.title,
            category: d.category,
            type: d.type,
            url: d.url,
            targetStudentIds: d.targetStudentIds || [],
          })),
          categories,
          currentDate: new Date().toISOString().slice(0, 10),
          currentTab,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessages(prev => [...prev, { role: 'ai', text: `Hata: ${data?.error || 'Bağlantı kurulamadı.'}` }]);
      } else {
        setMessages(prev => [...prev, { role: 'ai', text: data.reply || 'Hazır!' }]);
        if (Array.isArray(data.actions) && data.actions.length > 0) {
          await runActions(data.actions);
        }
      }
    } catch {
      setMessages(prev => [...prev, { role: 'ai', text: 'Sunucuya ulaşılamadı. Lütfen tekrar deneyin.' }]);
    } finally {
      setLoading(false);
    }
  };

  const firstName = students[0]?.name?.split(' ')[0] || 'öğrenci';

  return (
    <>
      {cursorVisible && (
        <div
          className="fixed z-[9999] pointer-events-none transition-all duration-500 ease-out"
          style={{ left: cursorPos.x, top: cursorPos.y }}
        >
          <div className="relative flex items-start">
            {clicking && (
              <span className="absolute -left-3 -top-3 w-8 h-8 rounded-full border-2 border-amber-400 animate-ping" />
            )}
            <MousePointer2
              className={`h-6 w-6 text-amber-400 drop-shadow-[0_0_8px_rgba(245,158,11,0.95)] fill-purple-600 transition-transform ${
                clicking ? 'scale-75' : 'scale-100'
              }`}
            />
            <span className="ml-1 mt-3 px-2.5 py-0.5 rounded-full bg-gradient-to-r from-amber-500 to-purple-600 text-white text-[10px] font-bold shadow-lg whitespace-nowrap flex items-center space-x-1">
              <Sparkles className="h-2.5 w-2.5" />
              <span>{cursorLabel}</span>
            </span>
          </div>
        </div>
      )}

      {!open && (
        <button
          onClick={() => setOpen(true)}
          className="fixed bottom-5 right-5 z-[9990] bg-gradient-to-r from-amber-500 via-orange-500 to-purple-600 hover:brightness-110 text-white font-bold px-4 py-3 rounded-2xl shadow-2xl flex items-center space-x-2 text-xs cursor-pointer transition-transform hover:scale-105 border border-white/20"
        >
          <Sparkles className="h-4 w-4" />
          <span>AI Asistan</span>
        </button>
      )}

      {open && (
        <div className="fixed bottom-5 right-5 z-[9990] w-[350px] max-w-[calc(100vw-24px)] h-[470px] max-h-[calc(100vh-40px)] bg-slate-950/95 border border-purple-500/40 rounded-2xl shadow-2xl flex flex-col overflow-hidden backdrop-blur-xl">
          <div className="p-3 bg-gradient-to-r from-slate-900 to-purple-950/80 border-b border-slate-700/60 flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-amber-500 to-purple-600 flex items-center justify-center text-white shadow">
                <Bot className="h-4 w-4" />
              </div>
              <div>
                <p className="text-xs font-bold text-white leading-tight">DersLink AI</p>
                <p className="text-[10px] text-amber-300">Canlı imleç • Tüm formlar</p>
              </div>
            </div>
            <button onClick={() => setOpen(false)} className="text-slate-400 hover:text-white p-1 cursor-pointer">
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-2.5 text-xs">
            {messages.map((m, i) => (
              <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`max-w-[85%] px-3 py-2 rounded-xl whitespace-pre-wrap leading-relaxed ${
                    m.role === 'user'
                      ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 font-medium'
                      : 'bg-slate-900 border border-slate-700/70 text-slate-100'
                  }`}
                >
                  {m.text}
                </div>
              </div>
            ))}
            {pendingDocActions.length > 0 && (
              <div className="bg-slate-900 border-2 border-amber-500/50 rounded-2xl p-3 space-y-2.5 shadow-xl">
                <p className="text-[11px] font-black text-amber-300 uppercase tracking-wide">
                  Onayınız Bekleniyor
                </p>
                <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                  {pendingDocActions.map((act, idx) => {
                    if (act.type === 'delete_documents') {
                      const targets = getDeleteTargets(act);
                      return (
                        <div key={idx} className="bg-rose-950/50 border border-rose-500/40 rounded-xl p-2.5 space-y-1">
                          <p className="text-[11px] font-bold text-rose-300">
                            🗑️ Silinecek doküman: {targets.length} adet
                          </p>
                          <p className="text-[10px] text-slate-300">
                            {act.scope === 'all' ? 'Tüm video dışı dokümanlar silinecek (konu anlatım videoları korunur).' : targets.map(t => t.title).slice(0, 5).join(', ') + (targets.length > 5 ? ` +${targets.length - 5}` : '')}
                          </p>
                        </div>
                      );
                    }
                    if (act.type === 'create_documents') {
                      const items = Array.isArray(act.items) ? act.items : [];
                      return (
                        <div key={idx} className="bg-emerald-950/40 border border-emerald-500/40 rounded-xl p-2.5 space-y-1">
                          <p className="text-[11px] font-bold text-emerald-300">
                            ➕ Eklenecek doküman: {items.length} adet
                          </p>
                          <p className="text-[10px] text-slate-300">
                            {items.map((it: any) => it.title).slice(0, 5).join(', ') + (items.length > 5 ? ` +${items.length - 5}` : '')}
                          </p>
                        </div>
                      );
                    }
                    if (act.type === 'update_documents') {
                      const items = Array.isArray(act.items) ? act.items : [];
                      return (
                        <div key={idx} className="bg-sky-950/40 border border-sky-500/40 rounded-xl p-2.5 space-y-1">
                          <p className="text-[11px] font-bold text-sky-300">
                            ✏️ Güncellenecek doküman: {items.length} adet
                          </p>
                        </div>
                      );
                    }
                    if (act.type === 'create_categories') {
                      const cats = Array.isArray(act.categories) ? act.categories : [];
                      return (
                        <div key={idx} className="bg-purple-950/40 border border-purple-500/40 rounded-xl p-2.5 space-y-1">
                          <p className="text-[11px] font-bold text-purple-300">
                            📁 Yeni kategori: {cats.join(', ')}
                          </p>
                        </div>
                      );
                    }
                    return null;
                  })}
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={applyingDocs}
                    onClick={executePendingDocActions}
                    className={`flex-1 py-2 rounded-xl text-[11px] font-black cursor-pointer disabled:opacity-50 ${
                      pendingDocActions.some(a => a.type === 'delete_documents')
                        ? 'bg-rose-500 hover:bg-rose-400 text-white'
                        : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                    }`}
                  >
                    {applyingDocs ? 'Uygulanıyor...' : 'Onayla ve Uygula'}
                  </button>
                  <button
                    type="button"
                    disabled={applyingDocs}
                    onClick={() => {
                      setPendingDocActions([]);
                      setMessages(prev => [...prev, { role: 'ai', text: 'İşlem iptal edildi.' }]);
                    }}
                    className="px-3 py-2 rounded-xl text-[11px] font-bold bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                  >
                    İptal
                  </button>
                </div>
              </div>
            )}

            {loading && (
              <div className="flex justify-start">
                <div className="bg-slate-900 border border-slate-700/70 text-amber-300 px-3 py-2 rounded-xl flex items-center space-x-2">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Düşünüyorum...</span>
                </div>
              </div>
            )}
            <div ref={listEndRef} />
          </div>

          <div className="px-3 pb-2 flex flex-wrap gap-1.5">
            <button
              onClick={() => handleSend(`${firstName} için 7. sınıf fiilimsiler 5 soruluk ödev hazırla`)}
              disabled={loading}
              className="text-[10px] bg-slate-900 hover:bg-slate-800 border border-amber-500/30 text-amber-300 px-2 py-1 rounded-lg cursor-pointer"
            >
              Fiilimsiler ödev
            </button>
            <button
              onClick={() => handleSend(`Yarın saat 19:00'a ${firstName} için Türkçe dersi ekle`)}
              disabled={loading}
              className="text-[10px] bg-slate-900 hover:bg-slate-800 border border-purple-500/30 text-purple-300 px-2 py-1 rounded-lg cursor-pointer"
            >
              Yarın 19:00 ders
            </button>
            <button
              onClick={() => handleSend('Yeni öğrenci oluştur adı Doğa')}
              disabled={loading}
              className="text-[10px] bg-slate-900 hover:bg-slate-800 border border-emerald-500/30 text-emerald-300 px-2 py-1 rounded-lg cursor-pointer"
            >
              Yeni öğrenci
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
              placeholder="Örn: Yeni öğrenci Doğa / Fiilimsiler ödev..."
              className="flex-1 bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="bg-gradient-to-r from-amber-500 to-purple-600 disabled:opacity-40 text-white p-2 rounded-xl cursor-pointer"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      )}
    </>
  );
};
