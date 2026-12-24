import React, { useState, useRef, useEffect } from 'react';
import { Sparkles, Send, X, Bot, Loader2, MousePointer2, ShieldCheck, AlertTriangle } from 'lucide-react';

export type TeacherTab =
  | 'dashboard'
  | 'students'
  | 'parents'
  | 'documents'
  | 'assignments'
  | 'summaries'
  | 'calendar'
  | 'aiLogs';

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

export interface VideoUpdateItem {
  videoId: string;
  title?: string;
  teacherNotes?: string;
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
    | 'create_categories'
    | 'delete_categories'
    | 'create_assignments'
    | 'delete_assignments'
    | 'create_exams'
    | 'delete_exams'
    | 'delete_events'
    | 'delete_students'
    | 'delete_parents'
    | 'update_videos'
    | 'delete_videos'
    | 'delete_ai_logs';
  tab?: TeacherTab;
  subTab?: 'chats' | 'videos';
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
  scope?: 'all' | 'except' | 'ids';
  docIds?: string[];
  ids?: string[];
  keepIds?: string[];
  reason?: string;
  categories?: string[];
}

interface AiAssistantProps {
  students: { id: string; name: string }[];
  parents: { id: string; name: string }[];
  documents: AiDocInfo[];
  categories: string[];
  assignments: { id: string; title: string; studentId?: string; status?: string; dueDate?: string }[];
  exams: { id: string; title: string; category?: string }[];
  events: { id: string; title: string; date?: string; time?: string }[];
  aiLogsCount: number;
  currentTab: TeacherTab;
  onNavigate: (tab: TeacherTab, subTab?: 'chats' | 'videos') => void;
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
  onDeleteCategories: (names: string[]) => Promise<number>;
  onCreateAssignments: (items: Array<{
    studentId: string;
    title: string;
    dueDate: string;
    description: string;
  }>) => Promise<number>;
  onDeleteAssignments: (ids: string[]) => Promise<number>;
  onCreateExams: (items: Array<{
    title: string;
    category: string;
    url: string;
  }>) => Promise<number>;
  onDeleteExams: (ids: string[]) => Promise<number>;
  onDeleteEvents: (ids: string[]) => Promise<number>;
  onDeleteStudents: (ids: string[]) => Promise<number>;
  onDeleteParents: (ids: string[]) => Promise<number>;
  onUpdateVideos: (items: Array<{
    videoId: string;
    title?: string;
    teacherNotes?: string;
  }>) => Promise<number>;
  onDeleteVideos: (ids: string[]) => Promise<number>;
  onDeleteAllAiLogs: () => Promise<number>;
}

interface Msg {
  role: 'user' | 'ai';
  text: string;
}

const CONFIRM_ACTION_TYPES = new Set<AiAction['type']>([
  'create_documents',
  'update_documents',
  'delete_documents',
  'create_categories',
  'delete_categories',
  'create_assignments',
  'delete_assignments',
  'create_exams',
  'delete_exams',
  'delete_events',
  'delete_students',
  'delete_parents',
  'update_videos',
  'delete_videos',
  'delete_ai_logs',
]);

const DESTRUCTIVE_ACTION_TYPES = new Set<AiAction['type']>([
  'delete_documents',
  'delete_categories',
  'delete_assignments',
  'delete_exams',
  'delete_events',
  'delete_students',
  'delete_parents',
  'delete_videos',
  'delete_ai_logs',
]);

const TAB_LABELS: Record<TeacherTab, string> = {
  dashboard: 'Genel Analiz',
  students: 'Öğrenciler',
  parents: 'Veliler',
  documents: 'Dokümanlar',
  assignments: 'Ödev & Sınav',
  summaries: 'Ödevler',
  calendar: 'Takvim',
  aiLogs: 'Çalışma Arkadaşı Yönetim',
};

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

function resolveStudentId(name: string | undefined, students: { id: string; name: string }[]): string {
  if (!name || name.toLowerCase() === 'all' || name.toLowerCase().includes('tüm')) return 'all';
  const target = name.trim().toLocaleLowerCase('tr-TR');
  const exact = students.find(s => s.name.toLocaleLowerCase('tr-TR') === target);
  if (exact) return exact.id;
  const partial = students.find(
    s =>
      s.name.toLocaleLowerCase('tr-TR').includes(target) ||
      target.includes(s.name.toLocaleLowerCase('tr-TR'))
  );
  return partial ? partial.id : 'all';
}

function parseBulkDocumentsPrompt(
  text: string,
  existingCategories: string[]
): { items: DocCreateItem[]; newCategories: string[] } | null {
  if (!/DOSYANIN\s+[İI]ÇER[İI]Ğ[İI]\s+BAŞLIK\s*:/i.test(text)) return null;

  const parts = text.split(/DOSYANIN\s+[İI]ÇER[İI]Ğ[İI]\s+BAŞLIK\s*:/i).slice(1);
  const items: DocCreateItem[] = [];
  const catSet = new Set<string>();
  const existingSet = new Set(existingCategories.map(c => c.trim()));

  for (const raw of parts) {
    const segs = raw.split(/\s*:?----+\s*/);
    const title = (segs[0] || '').trim().replace(/:+$/, '').trim();
    let category = '';
    let url = '';
    let teacherNotes = '';

    for (const seg of segs.slice(1)) {
      const s = seg.trim();
      if (/^KATEGOR[İI]\s*:/i.test(s)) {
        category = s.replace(/^KATEGOR[İI]\s*:\s*/i, '').trim();
      } else if (/^URL(\s+L[İI]NK)?\s*:/i.test(s)) {
        url = s.replace(/^URL(\s+L[İI]NK)?\s*:\s*/i, '').trim();
      } else if (/^(ÇÖZECEK\s+ÖĞRENC[İI]YE\s+)?TAL[İI]MAT\s*:/i.test(s)) {
        let note = s.replace(/^(ÇÖZECEK\s+ÖĞRENC[İI]YE\s+)?TAL[İI]MAT\s*:\s*/i, '').trim();
        note = note.replace(/[\s.]*Bu\s+d[oö]k[uü]manlar[ıi]n.*$/i, '').trim();
        teacherNotes = note;
      }
    }

    if (title && url) {
      const lowUrl = url.toLowerCase();
      const docType: 'pdf' | 'google-doc' | 'note' = lowUrl.includes('.pdf')
        ? 'pdf'
        : lowUrl.includes('docs.google.com')
        ? 'google-doc'
        : 'note';

      const finalCat = category || existingCategories[0] || 'Genel';
      if (category && !existingSet.has(finalCat)) {
        catSet.add(finalCat);
      }

      items.push({
        title,
        category: finalCat,
        docType,
        url,
        teacherNotes,
        studentNames: ['all'],
      });
    }
  }

  if (items.length === 0) return null;
  return { items, newCategories: Array.from(catSet) };
}

function getTabForAction(act: AiAction): { tab: TeacherTab; subTab?: 'chats' | 'videos' } | null {
  switch (act.type) {
    case 'create_documents':
    case 'update_documents':
    case 'delete_documents':
    case 'create_categories':
    case 'delete_categories':
      return { tab: 'documents' };
    case 'create_assignments':
    case 'delete_assignments':
    case 'create_exams':
    case 'delete_exams':
      return { tab: 'assignments' };
    case 'delete_events':
      return { tab: 'calendar' };
    case 'delete_students':
      return { tab: 'students' };
    case 'delete_parents':
      return { tab: 'parents' };
    case 'update_videos':
    case 'delete_videos':
      return { tab: 'aiLogs', subTab: 'videos' };
    case 'delete_ai_logs':
      return { tab: 'aiLogs', subTab: 'chats' };
    default:
      return null;
  }
}

export const AiAssistant: React.FC<AiAssistantProps> = ({
  students,
  parents,
  documents,
  categories,
  assignments,
  exams,
  events,
  aiLogsCount,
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
  onDeleteCategories,
  onCreateAssignments,
  onDeleteAssignments,
  onCreateExams,
  onDeleteExams,
  onDeleteEvents,
  onDeleteStudents,
  onDeleteParents,
  onUpdateVideos,
  onDeleteVideos,
  onDeleteAllAiLogs,
}) => {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<Msg[]>([
    {
      role: 'ai',
      text: 'Merhaba! DersLink Süper Yönetici AI hazırım. Tüm sekmeleri (Ödevler, Ödev & Sınav, Dokümanlar, Takvim, Çalışma Arkadaşı Yönetim...) açabilir, formları canlı imleçle doldurabilir ve tekli/toplu ekleme-güncelleme-silme işlemlerini onayınızla yapabilirim.',
    },
  ]);

  const [cursorVisible, setCursorVisible] = useState(false);
  const [cursorPos, setCursorPos] = useState({ x: 140, y: 140 });
  const [cursorLabel, setCursorLabel] = useState('DersLink AI');
  const [clicking, setClicking] = useState(false);
  const [pendingActions, setPendingActions] = useState<AiAction[]>([]);
  const [applyingActions, setApplyingActions] = useState(false);
  const listEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, open, pendingActions.length]);

  const nonVideoDocs = documents.filter(d => String(d.type || '').toLowerCase() !== 'video');
  const videoDocs = documents.filter(d => String(d.type || '').toLowerCase() === 'video');

  const clampPos = (x: number, y: number) => ({
    x: Math.max(16, Math.min(window.innerWidth - 200, x)),
    y: Math.max(16, Math.min(window.innerHeight - 48, y)),
  });

  const moveCursorTo = async (
    selector: string,
    label: string,
    clickEffect = true,
    fallback?: { x: number; y: number }
  ) => {
    setCursorVisible(true);
    setCursorLabel(label);

    const el = document.querySelector(selector) as HTMLElement | null;
    if (!el) {
      if (fallback) {
        setCursorPos(clampPos(fallback.x, fallback.y));
        await sleep(500);
      } else {
        setCursorPos(clampPos(window.innerWidth - 210, window.innerHeight - 210));
        await sleep(400);
      }
      if (clickEffect) {
        setClicking(true);
        await sleep(160);
        setClicking(false);
      }
      return null;
    }

    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    await sleep(180);
    const rect = el.getBoundingClientRect();
    setCursorPos(clampPos(rect.left + rect.width / 2, rect.top + rect.height / 2));
    await sleep(520);

    const prevShadow = el.style.boxShadow;
    const prevTransition = el.style.transition;
    el.style.transition = 'box-shadow 0.25s ease';
    el.style.boxShadow = '0 0 0 3px rgba(245, 158, 11, 0.92), 0 0 26px rgba(168, 85, 247, 0.6)';

    if (clickEffect) {
      setClicking(true);
      await sleep(170);
      setClicking(false);
    }

    await sleep(220);
    el.style.boxShadow = prevShadow;
    el.style.transition = prevTransition;
    return el;
  };

  const resolveStudentIdList = (names?: string[]): string[] => {
    if (!Array.isArray(names) || names.length === 0) return [];
    const hasAll = names.some(n => {
      const l = String(n || '').toLocaleLowerCase('tr-TR');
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

  const filterByScope = <T extends { id: string }>(
    list: T[],
    scope?: 'all' | 'except' | 'ids',
    ids?: string[],
    keepIds?: string[]
  ): T[] => {
    if (scope === 'all') return list;
    if (scope === 'except') {
      const keep = new Set(Array.isArray(keepIds) ? keepIds : []);
      return list.filter(item => !keep.has(item.id));
    }
    const idSet = new Set(Array.isArray(ids) ? ids : []);
    return list.filter(item => idSet.has(item.id));
  };

  const runActions = async (actions: AiAction[]) => {
    if (!actions.length) return;
    let queuedConfirm = false;

    for (const act of actions) {
      if (act.type === 'navigate' && act.tab) {
        await moveCursorTo(
          `[data-ai-tab="${act.tab}"]`,
          `${TAB_LABELS[act.tab] || act.tab} açılıyor...`,
          true
        );
        onNavigate(act.tab, act.subTab);
        await sleep(320);

        if (act.tab === 'aiLogs' && act.subTab) {
          await moveCursorTo(
            `[data-ai-subtab="${act.subTab}"]`,
            act.subTab === 'videos' ? 'Dosya Ekle & Videolar' : 'Sohbet Geçmişi',
            true
          );
          await sleep(260);
        }
        continue;
      }

      if (act.type === 'fill_assignment') {
        await moveCursorTo('[data-ai-tab="assignments"]', 'Ödev & Sınav açılıyor...', true);
        onNavigate('assignments');
        await sleep(280);
        const sid = resolveStudentId(act.studentName, students);
        await moveCursorTo('[data-ai-field="assign-student"]', 'Öğrenci seçiliyor...', true);
        onFillAssignment({ studentId: sid, title: '', dueDate: act.dueDate || '', description: '' });
        await sleep(160);

        await moveCursorTo('[data-ai-field="assign-title"]', 'Başlık yazılıyor...', true);
        onFillAssignment({ studentId: sid, title: act.title || '', dueDate: act.dueDate || '', description: '' });
        await sleep(160);

        if (act.dueDate) {
          await moveCursorTo('[data-ai-field="assign-date"]', 'Tarih giriliyor...', true);
        }

        await moveCursorTo('[data-ai-field="assign-desc"]', 'Talimat / sorular yazılıyor...', true);
        onFillAssignment({
          studentId: sid,
          title: act.title || '',
          dueDate: act.dueDate || '',
          description: act.description || '',
        });
        await sleep(220);

        await moveCursorTo('[data-ai-submit="assign"]', 'Onayınız bekleniyor ✨', false);
        await sleep(1600);
        continue;
      }

      if (act.type === 'fill_event') {
        await moveCursorTo('[data-ai-tab="calendar"]', 'Takvim açılıyor...', true);
        onNavigate('calendar');
        await sleep(280);
        const sid = resolveStudentId(act.studentName, students);
        await moveCursorTo('[data-ai-field="cal-title"]', 'Ders adı yazılıyor...', true);
        onFillEvent({
          studentId: sid,
          title: act.title || '',
          date: act.date || '',
          time: act.time || '19:00',
          description: '',
        });
        await sleep(160);

        await moveCursorTo('[data-ai-field="cal-date"]', 'Tarih & saat giriliyor...', true);
        await moveCursorTo('[data-ai-field="cal-desc"]', 'Detay yazılıyor...', true);
        onFillEvent({
          studentId: sid,
          title: act.title || '',
          date: act.date || '',
          time: act.time || '19:00',
          description: act.description || '',
        });
        await sleep(220);

        await moveCursorTo('[data-ai-submit="cal"]', 'Onayınız bekleniyor ✨', false);
        await sleep(1600);
        continue;
      }

      if (act.type === 'fill_student') {
        await moveCursorTo('[data-ai-tab="students"]', 'Öğrenciler açılıyor...', true);
        onNavigate('students');
        await sleep(280);
        await moveCursorTo('[data-ai-field="student-name"]', 'Ad soyad yazılıyor...', true);
        onFillStudent({ name: act.name || '', username: '', password: '' });
        await sleep(160);

        await moveCursorTo('[data-ai-field="student-user"]', 'Kullanıcı adı yazılıyor...', true);
        onFillStudent({ name: act.name || '', username: act.username || '', password: '' });
        await sleep(160);

        await moveCursorTo('[data-ai-field="student-pass"]', 'Şifre yazılıyor...', true);
        onFillStudent({ name: act.name || '', username: act.username || '', password: act.password || '' });
        await sleep(220);

        await moveCursorTo('[data-ai-submit="student"]', 'Onayınız bekleniyor ✨', false);
        await sleep(1600);
        continue;
      }

      if (act.type === 'fill_parent') {
        await moveCursorTo('[data-ai-tab="parents"]', 'Veliler açılıyor...', true);
        onNavigate('parents');
        await sleep(280);
        const sid = resolveStudentId(act.studentName, students);
        const linked = sid !== 'all' ? [sid] : [];

        await moveCursorTo('[data-ai-field="parent-name"]', 'Veli adı yazılıyor...', true);
        onFillParent({ name: act.name || '', username: '', password: '', linkedStudentIds: [] });
        await sleep(160);

        await moveCursorTo('[data-ai-field="parent-user"]', 'Kullanıcı adı yazılıyor...', true);
        onFillParent({ name: act.name || '', username: act.username || '', password: '', linkedStudentIds: [] });
        await sleep(160);

        await moveCursorTo('[data-ai-field="parent-pass"]', 'Şifre yazılıyor...', true);
        onFillParent({
          name: act.name || '',
          username: act.username || '',
          password: act.password || '',
          linkedStudentIds: linked,
        });
        await sleep(220);

        await moveCursorTo('[data-ai-submit="parent"]', 'Onayınız bekleniyor ✨', false);
        await sleep(1600);
        continue;
      }

      if (act.type === 'fill_exam') {
        await moveCursorTo('[data-ai-tab="assignments"]', 'Ödev & Sınav açılıyor...', true);
        onNavigate('assignments');
        await sleep(280);
        await moveCursorTo('[data-ai-field="exam-title"]', 'Sınav adı yazılıyor...', true);
        onFillExam({ title: act.title || '', category: act.category || 'Genel Deneme Sınavı', url: '' });
        await sleep(160);

        await moveCursorTo('[data-ai-field="exam-url"]', 'Link ekleniyor...', true);
        onFillExam({ title: act.title || '', category: act.category || 'Genel Deneme Sınavı', url: act.url || '' });
        await sleep(220);

        await moveCursorTo('[data-ai-submit="exam"]', 'Onayınız bekleniyor ✨', false);
        await sleep(1600);
        continue;
      }

      if (CONFIRM_ACTION_TYPES.has(act.type)) {
        const dest = getTabForAction(act);
        if (dest) {
          await moveCursorTo(
            `[data-ai-tab="${dest.tab}"]`,
            `${TAB_LABELS[dest.tab]} hazırlanıyor...`,
            true
          );
          onNavigate(dest.tab, dest.subTab);
          await sleep(280);
          if (dest.tab === 'aiLogs' && dest.subTab) {
            await moveCursorTo(
              `[data-ai-subtab="${dest.subTab}"]`,
              dest.subTab === 'videos' ? 'Videolar açılıyor...' : 'Sohbetler açılıyor...',
              true
            );
            await sleep(220);
          }
        }
        setPendingActions(prev => [...prev, act]);
        queuedConfirm = true;
      }
    }

    if (queuedConfirm) {
      await sleep(220);
      await moveCursorTo('[data-ai-confirm="box"]', 'Onayınız bekleniyor ✨', false);
      await sleep(1700);
    }

    setCursorVisible(false);
  };

  const executePendingActions = async () => {
    if (applyingActions || pendingActions.length === 0) return;
    setApplyingActions(true);
    setCursorVisible(true);
    setCursorLabel('İşlem uygulanıyor...');
    const reports: string[] = [];

    try {
      for (const act of pendingActions) {
        const dest = getTabForAction(act);
        if (dest) {
          onNavigate(dest.tab, dest.subTab);
          await moveCursorTo(`[data-ai-tab="${dest.tab}"]`, 'Uygulanıyor...', true);
        }

        if (act.type === 'create_categories' && Array.isArray(act.categories)) {
          const added = await onCreateCategories(act.categories.map(c => String(c || '').trim()).filter(Boolean));
          reports.push(`✅ ${added} yeni kategori eklendi.`);
        }

        if (act.type === 'delete_categories' && Array.isArray(act.categories)) {
          const removed = await onDeleteCategories(act.categories.map(c => String(c || '').trim()).filter(Boolean));
          reports.push(`🗑️ ${removed} kategori silindi.`);
        }

        if (act.type === 'create_documents' && Array.isArray(act.items)) {
          const payload = act.items
            .map((it: DocCreateItem) => ({
              title: String(it.title || '').trim(),
              category: String(it.category || categories[0] || 'Genel').trim(),
              type: (it.docType === 'pdf' || it.docType === 'google-doc' || it.docType === 'note'
                ? it.docType
                : 'note') as 'pdf' | 'google-doc' | 'note',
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
          const targets = filterByScope(nonVideoDocs, act.scope, act.docIds || act.ids, act.keepIds);
          const deleted = await onDeleteDocuments(targets.map(t => t.id));
          reports.push(`🗑️ ${deleted} doküman silindi (videolar korundu).`);
        }

        if (act.type === 'create_assignments' && Array.isArray(act.items)) {
          const payload = act.items
            .map((it: any) => ({
              studentId: resolveStudentId(it.studentName, students),
              title: String(it.title || '').trim(),
              dueDate: String(it.dueDate || new Date().toISOString().slice(0, 10)),
              description: String(it.description || '').trim(),
            }))
            .filter(it => it.title);
          const added = await onCreateAssignments(payload);
          reports.push(`✅ ${added} ödev oluşturuldu.`);
        }

        if (act.type === 'delete_assignments') {
          const targets = filterByScope(assignments, act.scope, act.ids, act.keepIds);
          const deleted = await onDeleteAssignments(targets.map(t => t.id));
          reports.push(`🗑️ ${deleted} ödev silindi.`);
        }

        if (act.type === 'create_exams' && Array.isArray(act.items)) {
          const payload = act.items
            .map((it: any) => ({
              title: String(it.title || '').trim(),
              category: String(it.category || 'Genel Deneme Sınavı').trim(),
              url: String(it.url || '').trim(),
            }))
            .filter(it => it.title);
          const added = await onCreateExams(payload);
          reports.push(`✅ ${added} sınav eklendi.`);
        }

        if (act.type === 'delete_exams') {
          const targets = filterByScope(exams, act.scope, act.ids, act.keepIds);
          const deleted = await onDeleteExams(targets.map(t => t.id));
          reports.push(`🗑️ ${deleted} sınav silindi.`);
        }

        if (act.type === 'delete_events') {
          const targets = filterByScope(events, act.scope, act.ids, act.keepIds);
          const deleted = await onDeleteEvents(targets.map(t => t.id));
          reports.push(`🗑️ ${deleted} takvim dersi silindi.`);
        }

        if (act.type === 'delete_students') {
          const targets = filterByScope(students, 'ids', act.ids, act.keepIds);
          const deleted = await onDeleteStudents(targets.map(t => t.id));
          reports.push(`🗑️ ${deleted} öğrenci silindi.`);
        }

        if (act.type === 'delete_parents') {
          const targets = filterByScope(parents, 'ids', act.ids, act.keepIds);
          const deleted = await onDeleteParents(targets.map(t => t.id));
          reports.push(`🗑️ ${deleted} veli silindi.`);
        }

        if (act.type === 'update_videos' && Array.isArray(act.items)) {
          const payload = act.items
            .map((it: VideoUpdateItem) => ({
              videoId: String(it.videoId || '').trim(),
              ...(it.title !== undefined ? { title: String(it.title).trim() } : {}),
              ...(it.teacherNotes !== undefined ? { teacherNotes: String(it.teacherNotes).trim() } : {}),
            }))
            .filter(it => it.videoId);
          const updated = await onUpdateVideos(payload);
          reports.push(`✅ ${updated} video güncellendi.`);
        }

        if (act.type === 'delete_videos') {
          const targets = filterByScope(videoDocs, act.scope, act.ids, act.keepIds);
          const deleted = await onDeleteVideos(targets.map(t => t.id));
          reports.push(`🗑️ ${deleted} konu anlatım videosu silindi.`);
        }

        if (act.type === 'delete_ai_logs') {
          const deleted = await onDeleteAllAiLogs();
          reports.push(`🗑️ ${deleted} AI sohbet kaydı temizlendi.`);
        }
      }

      setPendingActions([]);
      setCursorLabel('Tamamlandı! ✨');
      await sleep(1100);
      setMessages(prev => [
        ...prev,
        { role: 'ai', text: reports.length ? reports.join('\n') : 'İşlem tamamlandı.' },
      ]);
    } catch (err: any) {
      setMessages(prev => [
        ...prev,
        { role: 'ai', text: `Hata: ${err?.message || 'İşlem tamamlanamadı.'}` },
      ]);
    } finally {
      setApplyingActions(false);
      setCursorVisible(false);
    }
  };

  const handleSend = async (customText?: string) => {
    const text = (customText ?? input).trim();
    if (!text || loading) return;
    if (!customText) setInput('');
    setMessages(prev => [...prev, { role: 'user', text }]);

    // Yapılandırılmış toplu doküman şablonunu sunucuya göndermeden anında (0 ms) ayrıştır
    const bulkParsed = parseBulkDocumentsPrompt(text, categories);
    if (bulkParsed) {
      const bulkActions: AiAction[] = [];
      if (bulkParsed.newCategories.length > 0) {
        bulkActions.push({ type: 'create_categories', categories: bulkParsed.newCategories });
      }
      bulkActions.push({ type: 'create_documents', items: bulkParsed.items });

      setMessages(prev => [
        ...prev,
        {
          role: 'ai',
          text:
            `⚡ Toplu şablon anında algılandı! Zaman aşımı olmadan ${bulkParsed.items.length} doküman` +
            (bulkParsed.newCategories.length > 0
              ? ` ve ${bulkParsed.newCategories.length} yeni kategori`
              : '') +
            ` onayınız için hazırlandı. Aşağıdaki onay kartından tek tıkla ekleyebilirsiniz.`,
        },
      ]);
      await runActions(bulkActions);
      return;
    }

    setLoading(true);

    try {
      const res = await fetch('/api/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: text,
          students: students.map(s => ({ id: s.id, name: s.name })),
          parents: parents.map(p => ({ id: p.id, name: p.name })),
          categories,
          documents: documents.map(d => ({
            id: d.id,
            title: d.title,
            category: d.category,
            type: d.type,
            ...(d.type === 'video' && d.teacherNotes ? { teacherNotes: d.teacherNotes } : {}),
          })),
          assignments: assignments.map(a => ({
            id: a.id,
            title: a.title,
            studentId: a.studentId,
            status: a.status,
            dueDate: a.dueDate,
          })),
          exams: exams.map(e => ({ id: e.id, title: e.title, category: e.category })),
          events: events.map(e => ({ id: e.id, title: e.title, date: e.date, time: e.time })),
          aiLogsCount,
          currentDate: new Date().toISOString().slice(0, 10),
          currentTab,
          mode: 'teacher',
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

  const renderConfirmCard = (act: AiAction, idx: number) => {
    const summarizeTitles = (items: { title?: string; name?: string }[]) => {
      const names = items.map(i => i.title || i.name || 'Adsız').filter(Boolean);
      return names.slice(0, 5).join(', ') + (names.length > 5 ? ` +${names.length - 5}` : '');
    };

    if (act.type === 'delete_documents') {
      const targets = filterByScope(nonVideoDocs, act.scope, act.docIds || act.ids, act.keepIds);
      const keptNames = nonVideoDocs
        .filter(d => (act.keepIds || []).includes(d.id))
        .map(d => d.title)
        .join(', ');
      return (
        <div key={idx} className="bg-rose-950/50 border border-rose-500/40 rounded-xl p-2.5 space-y-1">
          <p className="text-[11px] font-bold text-rose-300">🗑️ Silinecek doküman: {targets.length} adet</p>
          <p className="text-[10px] text-slate-300">
            {act.scope === 'all'
              ? 'Tüm video dışı dokümanlar silinecek (konu anlatım videoları korunur).'
              : act.scope === 'except'
              ? `Korunanlar hariç ${targets.length} doküman silinecek (korunan: ${keptNames || 'yok'}).`
              : summarizeTitles(targets) || 'Eşleşen doküman bulunamadı.'}
          </p>
        </div>
      );
    }
    if (act.type === 'create_documents') {
      const items = Array.isArray(act.items) ? act.items : [];
      return (
        <div key={idx} className="bg-emerald-950/40 border border-emerald-500/40 rounded-xl p-2.5 space-y-1">
          <p className="text-[11px] font-bold text-emerald-300">➕ Eklenecek doküman: {items.length} adet</p>
          <p className="text-[10px] text-slate-300">{summarizeTitles(items)}</p>
        </div>
      );
    }
    if (act.type === 'update_documents') {
      const items = Array.isArray(act.items) ? act.items : [];
      return (
        <div key={idx} className="bg-sky-950/40 border border-sky-500/40 rounded-xl p-2.5 space-y-1">
          <p className="text-[11px] font-bold text-sky-300">✏️ Güncellenecek doküman: {items.length} adet</p>
          <p className="text-[10px] text-slate-300">{summarizeTitles(items)}</p>
        </div>
      );
    }
    if (act.type === 'create_categories') {
      return (
        <div key={idx} className="bg-purple-950/40 border border-purple-500/40 rounded-xl p-2.5 space-y-1">
          <p className="text-[11px] font-bold text-purple-300">
            📁 Eklenecek kategori: {(act.categories || []).join(', ')}
          </p>
        </div>
      );
    }
    if (act.type === 'delete_categories') {
      return (
        <div key={idx} className="bg-rose-950/50 border border-rose-500/40 rounded-xl p-2.5 space-y-1">
          <p className="text-[11px] font-bold text-rose-300">
            🗑️ Silinecek kategori: {(act.categories || []).join(', ')}
          </p>
        </div>
      );
    }
    if (act.type === 'create_assignments') {
      const items = Array.isArray(act.items) ? act.items : [];
      return (
        <div key={idx} className="bg-emerald-950/40 border border-emerald-500/40 rounded-xl p-2.5 space-y-1">
          <p className="text-[11px] font-bold text-emerald-300">➕ Oluşturulacak ödev: {items.length} adet</p>
          <p className="text-[10px] text-slate-300">{summarizeTitles(items)}</p>
        </div>
      );
    }
    if (act.type === 'delete_assignments') {
      const targets = filterByScope(assignments, act.scope, act.ids, act.keepIds);
      return (
        <div key={idx} className="bg-rose-950/50 border border-rose-500/40 rounded-xl p-2.5 space-y-1">
          <p className="text-[11px] font-bold text-rose-300">🗑️ Silinecek ödev: {targets.length} adet</p>
          <p className="text-[10px] text-slate-300">{summarizeTitles(targets)}</p>
        </div>
      );
    }
    if (act.type === 'create_exams') {
      const items = Array.isArray(act.items) ? act.items : [];
      return (
        <div key={idx} className="bg-emerald-950/40 border border-emerald-500/40 rounded-xl p-2.5 space-y-1">
          <p className="text-[11px] font-bold text-emerald-300">➕ Eklenecek sınav: {items.length} adet</p>
          <p className="text-[10px] text-slate-300">{summarizeTitles(items)}</p>
        </div>
      );
    }
    if (act.type === 'delete_exams') {
      const targets = filterByScope(exams, act.scope, act.ids, act.keepIds);
      return (
        <div key={idx} className="bg-rose-950/50 border border-rose-500/40 rounded-xl p-2.5 space-y-1">
          <p className="text-[11px] font-bold text-rose-300">🗑️ Silinecek sınav: {targets.length} adet</p>
          <p className="text-[10px] text-slate-300">{summarizeTitles(targets)}</p>
        </div>
      );
    }
    if (act.type === 'delete_events') {
      const targets = filterByScope(events, act.scope, act.ids, act.keepIds);
      return (
        <div key={idx} className="bg-rose-950/50 border border-rose-500/40 rounded-xl p-2.5 space-y-1">
          <p className="text-[11px] font-bold text-rose-300">🗑️ Silinecek takvim dersi: {targets.length} adet</p>
          <p className="text-[10px] text-slate-300">{summarizeTitles(targets)}</p>
        </div>
      );
    }
    if (act.type === 'delete_students') {
      const targets = filterByScope(students, 'ids', act.ids, act.keepIds);
      return (
        <div key={idx} className="bg-rose-950/60 border border-rose-500/50 rounded-xl p-2.5 space-y-1">
          <p className="text-[11px] font-bold text-rose-300">⚠️ Silinecek öğrenci: {targets.length} adet</p>
          <p className="text-[10px] text-slate-300">{summarizeTitles(targets)}</p>
        </div>
      );
    }
    if (act.type === 'delete_parents') {
      const targets = filterByScope(parents, 'ids', act.ids, act.keepIds);
      return (
        <div key={idx} className="bg-rose-950/60 border border-rose-500/50 rounded-xl p-2.5 space-y-1">
          <p className="text-[11px] font-bold text-rose-300">⚠️ Silinecek veli: {targets.length} adet</p>
          <p className="text-[10px] text-slate-300">{summarizeTitles(targets)}</p>
        </div>
      );
    }
    if (act.type === 'update_videos') {
      const items = Array.isArray(act.items) ? act.items : [];
      return (
        <div key={idx} className="bg-sky-950/40 border border-sky-500/40 rounded-xl p-2.5 space-y-1">
          <p className="text-[11px] font-bold text-sky-300">🎬 Güncellenecek video: {items.length} adet</p>
          <p className="text-[10px] text-slate-300">{summarizeTitles(items)}</p>
        </div>
      );
    }
    if (act.type === 'delete_videos') {
      const targets = filterByScope(videoDocs, act.scope, act.ids, act.keepIds);
      return (
        <div key={idx} className="bg-rose-950/60 border border-rose-500/50 rounded-xl p-2.5 space-y-1">
          <p className="text-[11px] font-bold text-rose-300">⚠️ Silinecek video: {targets.length} adet</p>
          <p className="text-[10px] text-slate-300">{summarizeTitles(targets)}</p>
        </div>
      );
    }
    if (act.type === 'delete_ai_logs') {
      return (
        <div key={idx} className="bg-rose-950/50 border border-rose-500/40 rounded-xl p-2.5 space-y-1">
          <p className="text-[11px] font-bold text-rose-300">
            🗑️ Tüm AI sohbet kayıtları ({aiLogsCount} adet) temizlenecek
          </p>
        </div>
      );
    }
    return null;
  };

  const hasDestructive = pendingActions.some(a => DESTRUCTIVE_ACTION_TYPES.has(a.type));
  const firstName = students[0]?.name?.split(' ')[0] || 'öğrenci';

  return (
    <>
      {cursorVisible && (
        <div
          className="fixed z-[10000] pointer-events-none transition-all duration-500 ease-out"
          style={{ left: cursorPos.x, top: cursorPos.y }}
        >
          <div className="relative flex items-start">
            {clicking ? (
              <span className="absolute -left-3 -top-3 w-9 h-9 rounded-full border-2 border-amber-400 animate-ping" />
            ) : (
              <span className="absolute -left-2 -top-2 w-7 h-7 rounded-full bg-amber-400/25 blur-sm animate-pulse" />
            )}
            <MousePointer2
              className={`h-6 w-6 text-amber-300 drop-shadow-[0_0_10px_rgba(245,158,11,1)] fill-purple-600 transition-transform ${
                clicking ? 'scale-75' : 'scale-100'
              }`}
            />
            <span className="ml-1 mt-3 px-2.5 py-0.5 rounded-full bg-gradient-to-r from-amber-500 to-purple-600 text-white text-[10px] font-bold shadow-xl border border-white/20 whitespace-nowrap flex items-center space-x-1">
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
        <div className="fixed bottom-5 right-5 z-[9990] w-[365px] max-w-[calc(100vw-24px)] h-[500px] max-h-[calc(100vh-40px)] bg-slate-950/95 border border-purple-500/40 rounded-2xl shadow-2xl flex flex-col overflow-hidden backdrop-blur-xl">
          <div className="p-3 bg-gradient-to-r from-slate-900 to-purple-950/80 border-b border-slate-700/60 flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-amber-500 to-purple-600 flex items-center justify-center text-white shadow">
                <Bot className="h-4 w-4" />
              </div>
              <div>
                <p className="text-xs font-bold text-white leading-tight flex items-center gap-1.5">
                  <span>DersLink AI</span>
                  <span className="px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-300 text-[9px] font-black border border-amber-500/30">
                    SÜPER YÖNETİCİ
                  </span>
                </p>
                <p className="text-[10px] text-slate-300">Canlı imleç • Tüm sekmeler ve işlemler</p>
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

            {pendingActions.length > 0 && (
              <div
                data-ai-confirm="box"
                className={`bg-slate-900 border-2 rounded-2xl p-3 space-y-2.5 shadow-xl ${
                  hasDestructive ? 'border-rose-500/60' : 'border-amber-500/50'
                }`}
              >
                <p
                  className={`text-[11px] font-black uppercase tracking-wide flex items-center gap-1.5 ${
                    hasDestructive ? 'text-rose-300' : 'text-amber-300'
                  }`}
                >
                  {hasDestructive ? (
                    <AlertTriangle className="h-3.5 w-3.5" />
                  ) : (
                    <ShieldCheck className="h-3.5 w-3.5" />
                  )}
                  <span>Onayınız Bekleniyor ({pendingActions.length})</span>
                </p>
                <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
                  {pendingActions.map((act, idx) => renderConfirmCard(act, idx))}
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={applyingActions}
                    onClick={executePendingActions}
                    className={`flex-1 py-2 rounded-xl text-[11px] font-black cursor-pointer disabled:opacity-50 ${
                      hasDestructive
                        ? 'bg-rose-500 hover:bg-rose-400 text-white'
                        : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                    }`}
                  >
                    {applyingActions ? 'Uygulanıyor...' : 'Onayla ve Uygula'}
                  </button>
                  <button
                    type="button"
                    disabled={applyingActions}
                    onClick={() => {
                      setPendingActions([]);
                      setCursorVisible(false);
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
              onClick={() => handleSend('Ödevler sekmesini aç')}
              disabled={loading}
              className="text-[10px] bg-slate-900 hover:bg-slate-800 border border-cyan-500/30 text-cyan-300 px-2 py-1 rounded-lg cursor-pointer"
            >
              Gelen ödevler
            </button>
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
              onClick={() => handleSend('Dosya Ekle ve Videolar bölümünü aç')}
              disabled={loading}
              className="text-[10px] bg-slate-900 hover:bg-slate-800 border border-emerald-500/30 text-emerald-300 px-2 py-1 rounded-lg cursor-pointer"
            >
              Videolar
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
              placeholder="İstediğiniz her işlemi yazın..."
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
