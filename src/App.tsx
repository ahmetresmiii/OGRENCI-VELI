import React, { useState, useEffect } from 'react';
import { initializeApp } from "firebase/app";
import { getFirestore, collection, doc, setDoc, deleteDoc, onSnapshot, getDocs, updateDoc, deleteField, query, where } from "firebase/firestore";
import { teacherSignIn, userSignIn, createLogin, logout } from './auth';
import { AiAssistant } from './AiAssistant';
import { StudentAi, renderRichText } from './StudentAi';
import { HomeworkSubmission } from './HomeworkSubmission';
import { MobileUploadPage } from './MobileUploadPage';
import { LoginBackdrop, OwlMascot, TiltCard, MagneticButton } from './LoginInteractive';
import { 
  UserPlus, 
  FileText, 
  Calendar, 
  Clock, 
  Trash2, 
  ExternalLink, 
  GraduationCap, 
  Sparkles, 
  Layers, 
  Video, 
  FileCheck, 
  ClipboardList, 
  TrendingUp, 
  LogOut, 
  Check, 
  ArrowRight,
  CalendarDays,
  FileSpreadsheet,
  Shield,
  Users,
  MonitorPlay,
  Heart,
  Lock,
  AlertTriangle,
  BarChart3,
  ChevronDown,
  ChevronUp,
  FileUp,
  Award,
  Target,
  BookOpen,
  PenLine,
  Save,
  X,
  Database,
  Wifi
} from 'lucide-react';

// --- FIREBASE CONFIGURATION ---
const firebaseConfig = {
  apiKey: "AIzaSyBqxSvtSrKLjb-0Yq91abjXhqPy8JIbSJs",
  authDomain: "veliogrenci-cce71.firebaseapp.com",
  projectId: "veliogrenci-cce71",
  storageBucket: "veliogrenci-cce71.firebasestorage.app",
  messagingSenderId: "1092640766125",
  appId: "1:1092640766125:web:c3b7c7dc99606515946e24",
  measurementId: "G-JQ5PGHB7K9"
};

// Initialize Firebase App & Firestore Database
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

// --- DATA TYPE DEFINITIONS ---
interface Student {
  id: string;
  name: string;
  username: string;
  passwordHash: string;
  avatarSeed: string;
  createdAt: string;
  parentIds: string[];
  teacherNotes?: string;
}

interface Parent {
  id: string;
  name: string;
  username: string;
  passwordHash: string;
  linkedStudentIds: string[];
  createdAt: string;
}

interface DocumentItem {
  id: string;
  title: string;
  category: string;
  type: 'google-doc' | 'video' | 'link' | 'summary' | 'pdf';
  url: string;
  teacherNotes: string;
  createdAt: string;
  fileName?: string;
  targetStudentIds?: string[];
}

interface Assignment {
  id: string;
  studentId: string;
  title: string;
  description: string;
  dueDate: string;
  status: 'Bekliyor' | 'Tamamlandı';
  studentNotes?: string;
  submissionUrl?: string;
  submissionFiles?: string[];
  submittedAt?: string;
}

interface ExamItem {
  id: string;
  title: string;
  examUrl: string;
  description: string;
  category: string;
  createdAt: string;
}

interface CalendarEvent {
  id: string;
  title: string;
  date: string;
  time: string;
  studentId?: string;
  description: string;
  status: 'Planlandı' | 'Ders Yapıldı (Öğrenciden Düşüldü)';
  teacherSummary?: string;
  recordingUrl?: string;
  recordingTitle?: string;
}


export default function App() {
  // --- STATE ---
  const [currentRole, setCurrentRole] = useState<'guest' | 'teacher' | 'student' | 'parent'>('guest');
  const [currentStudentUser, setCurrentStudentUser] = useState<Student | null>(null);
  const [currentParentUser, setCurrentParentUser] = useState<Parent | null>(null);

  // Connection alert feedback
  const [firebaseStatus, setFirebaseStatus] = useState<'Bağlanıyor' | 'Aktif (Canlı)' | 'Yerel Mod / Kurallar Bekleniyor'>('Bağlanıyor');

  // Core records
  const [students, setStudents] = useState<Student[]>([]);
  const [parents, setParents] = useState<Parent[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const nonVideoDocs = documents.filter(d => d.type !== 'video');
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [exams, setExams] = useState<ExamItem[]>([]);
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [announcements, setAnnouncements] = useState<Array<{ id: string; title: string; message: string; createdAt: string; timestamp: number }>>([]);
  const [newAnnTitle, setNewAnnTitle] = useState('');
  const [newAnnMessage, setNewAnnMessage] = useState('');

  // Tab views
  const [teacherTab, setTeacherTab] = useState<'dashboard' | 'students' | 'parents' | 'documents' | 'assignments' | 'summaries' | 'calendar' | 'aiLogs' | 'addFile'>('dashboard');
  const [videoMode, setVideoMode] = useState<'upload' | 'link' | 'bulkYoutube'>('bulkYoutube');
  const [videoTitle, setVideoTitle] = useState('');
  const [videoTags, setVideoTags] = useState('');
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoLink, setVideoLink] = useState('');
  const [videoProgress, setVideoProgress] = useState(0);
  const [videoUploading, setVideoUploading] = useState(false);
  const [videoStatus, setVideoStatus] = useState('');
  const [bulkYoutubeText, setBulkYoutubeText] = useState('');
  const [bulkYoutubeItems, setBulkYoutubeItems] = useState<Array<{
    url: string;
    videoId: string | null;
    title: string;
    keywords: string;
    error: string | null;
    selected: boolean;
    alreadyExists: boolean;
  }>>([]);
  const [bulkFetching, setBulkFetching] = useState(false);
  const [bulkSaving, setBulkSaving] = useState(false);
  const [bulkStatus, setBulkStatus] = useState('');
  const [aiLogs, setAiLogs] = useState<any[]>([]);
  const [aiLogFilter, setAiLogFilter] = useState<string>('all');
  const [aiMgmtTab, setAiMgmtTab] = useState<'chats' | 'videos'>('chats');
  const [aiLogSearch, setAiLogSearch] = useState<string>('');
  const [loginRoleTab, setLoginRoleTab] = useState<'student' | 'teacher' | 'parent'>('student');
  const [isPasswordFocused, setIsPasswordFocused] = useState(false);
  const [studentDocSearch, setStudentDocSearch] = useState('');
  const [studentDocCategory, setStudentDocCategory] = useState('all');
  const [studentUsage, setStudentUsage] = useState<Record<string, number>>({});
  const [studentTab, setStudentTab] = useState<'dashboard' | 'documents' | 'assignments' | 'exams' | 'calendar'>('dashboard');
  const [parentTab, setParentTab] = useState<'dashboard' | 'student-status' | 'recordings' | 'calendar'>('dashboard');

  // Credentials
  const [teacherPass, setTeacherPass] = useState('');
  const [teacherError, setTeacherError] = useState('');

  // Form input states
  const [newStudentName, setNewStudentName] = useState('');
  const [newStudentUser, setNewStudentUser] = useState('');
  const [newStudentPass, setNewStudentPass] = useState('');
  const [newStudentNotes, setNewStudentNotes] = useState('');

  const [newParentName, setNewParentName] = useState('');
  const [newParentUser, setNewParentUser] = useState('');
  const [newParentPass, setNewParentPass] = useState('');
  const [newParentLinkedStudents, setNewParentLinkedStudents] = useState<string[]>([]);

  const [newCatName, setNewCatName] = useState('');
  const [docTitle, setDocTitle] = useState('');
  const [docCategory, setDocCategory] = useState('');
  const [docType, setDocType] = useState<'google-doc' | 'video' | 'link' | 'summary' | 'pdf'>('google-doc');
  const [docUrl, setDocUrl] = useState('');
  const [docNotes, setDocNotes] = useState('');
  const [docTargetStudentIds, setDocTargetStudentIds] = useState<string[]>([]);
  const [selectedPdfFile, setSelectedPdfFile] = useState<File | null>(null);

  const [assignStudentId, setAssignStudentId] = useState('all');
  const [assignTitle, setAssignTitle] = useState('');
  const [assignDesc, setAssignDesc] = useState('');
  const [assignDueDate, setAssignDueDate] = useState('');

  const [examTitle, setExamTitle] = useState('');
  const [examUrl, setExamUrl] = useState('');
  const [examDesc, setExamDesc] = useState('');
  const [examCat, setExamCat] = useState('Genel Deneme Sınavı');

  const [calTitle, setCalTitle] = useState('');
  const [calDate, setCalDate] = useState('');
  const [calTime, setCalTime] = useState('');
  const [calDesc, setCalDesc] = useState('');
  const [calStudentId, setCalStudentId] = useState('all');
  
  // Login forms
  const [studentLoginUser, setStudentLoginUser] = useState('');
  const [studentLoginPass, setStudentLoginPass] = useState('');
  const [loginError, setLoginError] = useState('');

  const [parentLoginUser, setParentLoginUser] = useState('');
  const [parentLoginPass, setParentLoginPass] = useState('');
  const [parentLoginError, setParentLoginError] = useState('');

  // Modals / extra UI logic
  const [submittingAssignmentId, setSubmittingAssignmentId] = useState<string | null>(null);
  const [studentSubmissionUrl, setStudentSubmissionUrl] = useState('');
  const [studentSubmissionNotes, setStudentSubmissionNotes] = useState('');
  const [studentSubmissionFiles, setStudentSubmissionFiles] = useState<File[]>([]);
  const [expandedRecordingId, setExpandedRecordingId] = useState<string | null>(null);
  const [editingStudentId, setEditingStudentId] = useState<string | null>(null);
  const [editNotesValue, setEditNotesValue] = useState('');

  const pw = React.useRef<Record<string, string>>({});
  const withPw = (x: any) => ({ ...x, passwordHash: x.passwordHash ?? pw.current[x.id] ?? '' });

  useEffect(() => {
    ['students','parents','categories','documents','assignments','exams','events'].forEach(k => localStorage.removeItem('derslink_' + k));
    if (currentRole === 'guest') { logout(); pw.current = {}; setStudents([]); setParents([]); setDocuments([]); setAssignments([]); setExams([]); setEvents([]); setAnnouncements([]); return; }
    const off: (() => void)[] = [];
    const fail = (e: unknown) => { console.warn(e); setFirebaseStatus('Yerel Mod / Kurallar Bekleniyor'); };
    const watch = (ref: any, set: (items: any[]) => void) => off.push(onSnapshot(ref, (snap: any) => {
      set(snap.docs ? snap.docs.map((d: any) => d.data()) : snap.exists() ? [snap.data()] : []);
      setFirebaseStatus('Aktif (Canlı)');
    }, fail));
    watch(collection(db, 'categories'), i => { if (i.length) setCategories(i.map(c => c.name)); });
    watch(collection(db, 'documents'), setDocuments);
    watch(collection(db, 'exams'), setExams);
    watch(collection(db, 'announcements'), (items) => setAnnouncements([...items].sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0))));
    if (currentRole === 'teacher') {
      off.push(onSnapshot(collection(db, 'secrets'), snap => {
        snap.forEach(d => { pw.current[d.id] = d.data().password; });
        setStudents(x => x.map(withPw)); setParents(x => x.map(withPw));
      }, fail));
      watch(collection(db, 'students'), i => setStudents(i.map(withPw)));
      watch(collection(db, 'parents'), i => setParents(i.map(withPw)));
      watch(collection(db, 'assignments'), setAssignments);
      watch(collection(db, 'events'), setEvents);
      watch(collection(db, 'aiLogs'), (items) => setAiLogs([...items].sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0))));
    } else {
      const ids: string[] = currentRole === 'student' ? [currentStudentUser!.id] : currentParentUser!.linkedStudentIds;
      const found: Record<string, any> = {};
      ids.forEach(id => watch(doc(db, 'students', id), i => { found[id] = i[0]; setStudents(Object.values(found).filter(Boolean)); }));
      if (currentRole === 'parent') setParents([currentParentUser!]);
      const scope = where('studentId', 'in', [...ids.slice(0, 28), '', 'all']);
      watch(query(collection(db, 'assignments'), scope), setAssignments);
      watch(query(collection(db, 'events'), scope), setEvents);
    }
    return () => off.forEach(f => f());
  }, [currentRole]);

  // --- WRITE WRAPPERS TO FIREBASE & LOCAL STORAGE (DUAL RESILIENCE) ---
  const saveDocToFirebase = async (collectionName: string, id: string, dataObj: any) => {
    try {
      if ((collectionName === 'students' || collectionName === 'parents') && dataObj.passwordHash !== undefined) {
        const { passwordHash, ...rest } = dataObj;
        if (passwordHash && !pw.current[id]) await createLogin(collectionName === 'students' ? 'student' : 'parent', id, rest.username, passwordHash);
        dataObj = rest;
      }
      await setDoc(doc(db, collectionName, id), dataObj);
    } catch (err) {
      alert('Kayıt Firebase\'e yazılamadı. Kullanıcı adı daha önce kullanılmış olabilir.');
      console.warn(`Firebase yazma uyarısı (${collectionName}): veritabanı kuralları kilitli olabilir. Yerel senkronizasyon anında gerçekleştirildi.`);
    }
  };

  const deleteDocFromFirebase = async (collectionName: string, id: string) => {
    try {
      await deleteDoc(doc(db, collectionName, id));
    } catch (err) {
      console.warn(`Firebase silme uyarısı (${collectionName}). Yerel kopya temizlendi.`);
    }
  };

  // --- ACTIONS ---

  const handleTeacherLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setTeacherError('');
    try {
      await teacherSignIn(teacherPass);
      setCurrentRole('teacher');
      setTeacherTab('dashboard');
      setTeacherPass('');
    } catch {
      setTeacherError('Hatalı şifre! Lütfen doğru şifreyi girin.');
    }
  };

  const createAllLogins = async () => {
    let ok = 0; const bad: string[] = [];
    for (const [role, list] of [['student', students], ['parent', parents]] as const) {
      for (const u of list) {
        try { await createLogin(role, u.id, u.username, u.passwordHash); ok++; }
        catch (e) { console.warn(e); bad.push(u.username); }
      }
    }
    for (const d of (await getDocs(collection(db, 'events'))).docs) {
      if (d.data().studentId === undefined) await updateDoc(d.ref, { studentId: '' });
    }
    alert(`${ok} giriş hazır.` + (bad.length ? ' Açılamayan: ' + bad.join(', ') : ''));
  };

  const removePlainPasswords = async () => {
    if (!window.confirm('Yeni girişleri denediniz mi?')) return;
    for (const name of ['students', 'parents']) {
      for (const d of (await getDocs(collection(db, name))).docs) {
        if (pw.current[d.id] !== undefined) await updateDoc(d.ref, { passwordHash: deleteField() });
      }
    }
    alert('Şifreler taşındı.');
  };

  const handleAddStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStudentName || !newStudentUser || !newStudentPass) {
      alert('Lütfen tüm öğrenci bilgilerini eksiksiz doldurun.');
      return;
    }
    if (students.some(s => s.username.toLowerCase() === newStudentUser.toLowerCase())) {
      alert('Bu kullanıcı adı zaten başka bir öğrenciye tanımlanmış.');
      return;
    }
    const newStudent: Student = {
      id: 'stud_' + Date.now(),
      name: newStudentName,
      username: newStudentUser.trim(),
      passwordHash: newStudentPass,
      avatarSeed: Math.floor(Math.random() * 100 + 1).toString(),
      createdAt: new Date().toLocaleDateString('tr-TR'),
      parentIds: [],
      teacherNotes: newStudentNotes || ''
    };

    // Optimistic dual update
    const updated = [...students, newStudent];
    setStudents(updated);
    await saveDocToFirebase("students", newStudent.id, newStudent);

    setNewStudentName('');
    setNewStudentUser('');
    setNewStudentPass('');
    setNewStudentNotes('');
    alert('Öğrenci başarıyla veritabanına kaydedildi!');
  };

  const handleDeleteStudent = async (id: string) => {
    if (window.confirm('Bu öğrenciyi ve kayıtları silmek istediğinize emin misiniz?')) {
      const updated = students.filter(s => s.id !== id);
      setStudents(updated);
      const login = (await getDocs(query(collection(db, 'secrets'), where('__name__', '==', id)))).docs[0];
      if (login) { await deleteDocFromFirebase('users', login.data().uid); await deleteDocFromFirebase('secrets', id); }
      await deleteDocFromFirebase("students", id);

      // Clean assignments
      assignments.forEach(async (a) => {
        if (a.studentId === id) {
          await deleteDocFromFirebase("assignments", a.id);
        }
      });
      const updatedAssigns = assignments.filter(a => a.studentId !== id);
      setAssignments(updatedAssigns);

      // Update linked parents
      parents.forEach(async (p) => {
        if (p.linkedStudentIds.includes(id)) {
          const updatedP = { ...p, linkedStudentIds: p.linkedStudentIds.filter(sid => sid !== id) };
          await saveDocToFirebase("parents", p.id, updatedP);
        }
      });
      const updatedParents = parents.map(p => ({
        ...p,
        linkedStudentIds: p.linkedStudentIds.filter(sid => sid !== id)
      }));
      setParents(updatedParents);
    }
  };

  const handleUpdateStudentNotes = async (studentId: string) => {
    const updated = students.map(s => {
      if (s.id === studentId) {
        return { ...s, teacherNotes: editNotesValue };
      }
      return s;
    });
    setStudents(updated);
    
    const target = updated.find(s => s.id === studentId);
    if (target) {
      await saveDocToFirebase("students", studentId, target);
    }

    setEditingStudentId(null);
    setEditNotesValue('');
    alert('Öğrenci notu güncellendi!');
  };

  const handleAddParent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newParentName || !newParentUser || !newParentPass) {
      alert('Lütfen tüm veli bilgilerini eksiksiz doldurun.');
      return;
    }
    if (parents.some(p => p.username.toLowerCase() === newParentUser.toLowerCase())) {
      alert('Bu kullanıcı adı zaten başka bir veliye tanımlanmış.');
      return;
    }
    const newParent: Parent = {
      id: 'parent_' + Date.now(),
      name: newParentName,
      username: newParentUser.trim(),
      passwordHash: newParentPass,
      linkedStudentIds: newParentLinkedStudents,
      createdAt: new Date().toLocaleDateString('tr-TR')
    };
    
    const updatedParents = [...parents, newParent];
    setParents(updatedParents);
    await saveDocToFirebase("parents", newParent.id, newParent);

    // Update students
    const updatedStudents = students.map(s => {
      if (newParentLinkedStudents.includes(s.id)) {
        return { ...s, parentIds: [...(s.parentIds || []), newParent.id] };
      }
      return s;
    });
    setStudents(updatedStudents);
    
    updatedStudents.forEach(async (s) => {
      if (newParentLinkedStudents.includes(s.id)) {
        await saveDocToFirebase("students", s.id, s);
      }
    });

    setNewParentName('');
    setNewParentUser('');
    setNewParentPass('');
    setNewParentLinkedStudents([]);
    alert('Veli başarıyla Firebase veritabanına kaydedildi!');
  };

  const handleDeleteParent = async (id: string) => {
    if (window.confirm('Bu veliyi silmek istediğinize emin misiniz?')) {
      const updatedParents = parents.filter(p => p.id !== id);
      setParents(updatedParents);
      const login = (await getDocs(query(collection(db, 'secrets'), where('__name__', '==', id)))).docs[0];
      if (login) { await deleteDocFromFirebase('users', login.data().uid); await deleteDocFromFirebase('secrets', id); }
      await deleteDocFromFirebase("parents", id);

      const updatedStudents = students.map(s => ({
        ...s,
        parentIds: (s.parentIds || []).filter(pid => pid !== id)
      }));
      setStudents(updatedStudents);
      
      updatedStudents.forEach(async (s) => {
        await saveDocToFirebase("students", s.id, s);
      });
    }
  };

  const toggleParentStudentLink = (studentId: string) => {
    setNewParentLinkedStudents(prev =>
      prev.includes(studentId) ? prev.filter(id => id !== studentId) : [...prev, studentId]
    );
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim()) return;
    if (categories.includes(newCatName.trim())) {
      alert('Bu kategori zaten mevcut.');
      return;
    }
    const updated = [...categories, newCatName.trim()];
    setCategories(updated);
    await saveDocToFirebase("categories", newCatName.trim(), { name: newCatName.trim() });
    setNewCatName('');
  };

  const handleRemoveCategory = async (cat: string) => {
    if (window.confirm(`"${cat}" kategorisini silmek istiyor musunuz?`)) {
      const updated = categories.filter(c => c !== cat);
      setCategories(updated);
      await deleteDocFromFirebase("categories", cat);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setSelectedPdfFile(e.target.files[0]);
    }
  };

  const handleAddDocument = async (e: React.FormEvent) => {
    e.preventDefault();
    const activeCategory = docCategory || categories[0] || 'Genel';
    if (!docTitle) {
      alert('Lütfen doküman başlığını girin.');
      return;
    }

    // Convert PDF to base64
    if (docType === 'pdf' && selectedPdfFile) {
      const reader = new FileReader();
      reader.onload = async (event) => {
        const base64Url = event.target?.result as string;
        const newDoc: DocumentItem = {
          id: 'doc_' + Date.now(),
          title: docTitle,
          category: activeCategory,
          type: 'pdf',
          targetStudentIds: docTargetStudentIds,
          url: base64Url,
          teacherNotes: docNotes || 'PDF dokümanı',
          createdAt: new Date().toLocaleDateString('tr-TR'),
          fileName: selectedPdfFile?.name
        };
        const updated = [...documents, newDoc];
        setDocuments(updated);
        await saveDocToFirebase("documents", newDoc.id, newDoc);

        setDocTitle('');
        setDocUrl('');
        setDocNotes('');
        setDocTargetStudentIds([]);
        setSelectedPdfFile(null);
        alert('PDF dosyası başarıyla Firebase veritabanına yüklendi!');
      };
      reader.readAsDataURL(selectedPdfFile);
      return;
    }

    if (!docUrl && docType !== 'pdf') {
      alert('Lütfen link adresini girin.');
      return;
    }

    const newDoc: DocumentItem = {
      id: 'doc_' + Date.now(),
      title: docTitle,
      category: activeCategory,
      targetStudentIds: docTargetStudentIds,
      type: docType,
      url: docUrl,
      teacherNotes: docNotes || 'Öğretmen not bırakmadı.',
      createdAt: new Date().toLocaleDateString('tr-TR')
    };
    const updated = [...documents, newDoc];
    setDocuments(updated);
    await saveDocToFirebase("documents", newDoc.id, newDoc);

    setDocTitle('');
    setDocUrl('');
    setDocNotes('');
    setDocTargetStudentIds([]);
    setSelectedPdfFile(null);
    alert('Doküman başarıyla Firebase veritabanına eklendi!');
  };

  const handleDeleteDocument = async (id: string) => {
    if (window.confirm('Bu dokümanı silmek istediğinize emin misiniz?')) {
      const updated = documents.filter(d => d.id !== id);
      setDocuments(updated);
      await deleteDocFromFirebase("documents", id);
    }
  };

  const handleCreateAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignTitle || !assignDueDate) {
      alert('Lütfen ödev başlığını ve son teslim tarihini belirleyin.');
      return;
    }
    const newAssign: Assignment = {
      id: 'assign_' + Date.now(),
      studentId: assignStudentId,
      title: assignTitle,
      description: assignDesc || 'Detaylı açıklama belirtilmedi.',
      dueDate: assignDueDate,
      status: 'Bekliyor'
    };
    const updated = [...assignments, newAssign];
    setAssignments(updated);
    await saveDocToFirebase("assignments", newAssign.id, newAssign);

    setAssignTitle('');
    setAssignDesc('');
    setAssignDueDate('');
    alert(assignStudentId === 'all' ? 'Ödev tüm öğrencilere iletildi!' : 'Ödev ilgili öğrenciye iletildi!');
  };

  const handleDeleteAssignment = async (id: string) => {
    if (window.confirm('Bu ödevi kaldırmak istiyor musunuz?')) {
      const updated = assignments.filter(a => a.id !== id);
      setAssignments(updated);
      await deleteDocFromFirebase("assignments", id);
    }
  };

  const handleCreateExam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!examTitle || !examUrl) {
      alert('Lütfen sınav adını ve linkini yazın.');
      return;
    }
    const newExam: ExamItem = {
      id: 'exam_' + Date.now(),
      title: examTitle,
      examUrl: examUrl,
      description: examDesc || 'Sınav süresi öğretmen tarafından yönetilir.',
      category: examCat,
      createdAt: new Date().toLocaleDateString('tr-TR')
    };
    const updated = [...exams, newExam];
    setExams(updated);
    await saveDocToFirebase("exams", newExam.id, newExam);

    setExamTitle('');
    setExamUrl('');
    setExamDesc('');
    alert('Sınav bağlantısı oluşturuldu!');
  };

  const handleDeleteExam = async (id: string) => {
    if (window.confirm('Bu sınav linkini kaldırmak istiyor musunuz?')) {
      const updated = exams.filter(e => e.id !== id);
      setExams(updated);
      await deleteDocFromFirebase("exams", id);
    }
  };

  const handleCreateCalendarEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!calTitle || !calDate || !calTime) {
      alert('Lütfen ders adını, gününü ve saatini girin.');
      return;
    }
    const newEvt: CalendarEvent = {
      id: 'evt_' + Date.now(),
      title: calTitle,
      date: calDate,
      time: calTime,
      studentId: calStudentId,
      description: calDesc || 'Planlı Canlı Ders.',
      status: 'Planlandı'
    };
    const updated = [...events, newEvt];
    setEvents(updated);
    await saveDocToFirebase("events", newEvt.id, newEvt);

    setCalTitle('');
    setCalDate('');
    setCalTime('');
    setCalDesc('');
    alert('Ders takvime eklendi!');
  };

  const handleMarkLessonCompleted = async (id: string, notes: string, recordingUrl?: string) => {
    const updated = events.map(evt => {
      if (evt.id === id) {
        return {
          ...evt,
          status: 'Ders Yapıldı (Öğrenciden Düşüldü)' as const,
          teacherSummary: notes || 'Bu ders başarıyla tamamlandı.',
          recordingUrl: recordingUrl || undefined,
          recordingTitle: recordingUrl ? 'Canlı Ders Ekran Kaydı' : undefined
        };
      }
      return evt;
    });
    setEvents(updated);
    
    const changedEvt = updated.find(e => e.id === id);
    if (changedEvt) {
      await saveDocToFirebase("events", id, changedEvt);
    }
    alert('Ders yapıldı olarak tescillendi!');
  };

  const handleDeleteEvent = async (id: string) => {
    if (window.confirm('Bu takvim kaydını silmek istiyor musunuz?')) {
      const updated = events.filter(e => e.id !== id);
      setEvents(updated);
      await deleteDocFromFirebase("events", id);
    }
  };

  const notifyTelegram = (event: string, studentName: string, detail?: string) => {
    try {
      fetch('/api/notify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ event, studentName, detail })
      }).catch(() => {});
    } catch {
      // Telegram hatası öğrenci akışını etkilemesin
    }
  };

  const STUDENT_TAB_LABELS: Record<string, string> = {
    dashboard: 'Ana Sayfa',
    documents: 'Dokümanlar',
    assignments: 'Ödevler',
    exams: 'Sınavlar',
    calendar: 'Takvim',
  };

  useEffect(() => {
    if (!currentStudentUser) {
      setStudentUsage({});
      return;
    }
    try {
      const saved = localStorage.getItem(`derslink_usage_${currentStudentUser.id}`);
      setStudentUsage(saved ? JSON.parse(saved) : {});
    } catch {
      setStudentUsage({});
    }
  }, [currentStudentUser?.id]);

  const handleStudentTabChange = (tab: 'dashboard' | 'documents' | 'assignments' | 'exams' | 'calendar') => {
    setStudentTab(tab);
    if (currentStudentUser && tab !== 'dashboard') {
      setStudentUsage(prev => {
        const next = { ...prev, [tab]: (prev[tab] || 0) + 1 };
        try {
          localStorage.setItem(`derslink_usage_${currentStudentUser.id}`, JSON.stringify(next));
        } catch {}
        return next;
      });
    }
    if (currentStudentUser && tab !== studentTab) {
      notifyTelegram('👀 Sekme Değiştirdi', currentStudentUser.name, `${STUDENT_TAB_LABELS[tab] || tab} sekmesini açtı.`);
    }
  };

  const handleStudentLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    if (!studentLoginUser || !studentLoginPass) {
      setLoginError('Kullanıcı adı ve şifre girin.');
      return;
    }
    const found = await userSignIn('student', studentLoginUser, studentLoginPass).catch(() => null);
    if (found) {
      setCurrentStudentUser(found);
      setCurrentRole('student');
      setStudentTab('dashboard');
      notifyTelegram('🟢 Sisteme Giriş Yaptı', found.name, 'Öğrenci paneline giriş yaptı.');
    } else {
      setLoginError('Hatalı kullanıcı adı veya şifre!');
    }
  };

  const handleParentLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setParentLoginError('');
    if (!parentLoginUser || !parentLoginPass) {
      setParentLoginError('Kullanıcı adı ve şifre girin.');
      return;
    }
    const found = await userSignIn('parent', parentLoginUser, parentLoginPass).catch(() => null);
    if (found) {
      setCurrentParentUser(found);
      setCurrentRole('parent');
      setParentTab('dashboard');
    } else {
      setParentLoginError('Hatalı kullanıcı adı veya şifre!');
    }
  };
const uploadToCloudinary = async (file: File): Promise<string> => {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('upload_preset', 'derslik');

  const response = await fetch(
    'https://api.cloudinary.com/v1_1/vnpkeqxg/image/upload',
    {
      method: 'POST',
      body: formData
    }
  );

 if (!response.ok) {
  const errorData = await response.json();
  throw new Error(
    errorData?.error?.message || `Cloudinary hata kodu: ${response.status}`
  );
}

  const data = await response.json();
  return data.secure_url;
};

const MAX_CLOUDINARY_FREE_VIDEO_BYTES = 100 * 1024 * 1024; // 100 MB (Cloudinary Free plan sınırı)

const uploadVideoToCloudinary = async (
  file: File,
  onProgress?: (pct: number, part: number, totalParts: number) => void
): Promise<string> => {
  const chunkSize = 10 * 1024 * 1024; // 10 MB parçalar halinde yükle
  const totalChunks = Math.max(1, Math.ceil(file.size / chunkSize));
  const uniqueUploadId = `derslink_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  let secureUrl = '';

  for (let i = 0; i < totalChunks; i++) {
    const start = i * chunkSize;
    const end = Math.min(file.size, start + chunkSize);
    const chunk = file.slice(start, end);

    const formData = new FormData();
    formData.append('file', chunk, file.name);
    formData.append('upload_preset', 'derslik');

    const response = await fetch(
      'https://api.cloudinary.com/v1_1/vnpkeqxg/video/upload',
      {
        method: 'POST',
        headers: {
          'X-Unique-Upload-Id': uniqueUploadId,
          'Content-Range': `bytes ${start}-${end - 1}/${file.size}`
        },
        body: formData
      }
    );

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      const msg = errorData?.error?.message || `Cloudinary video hata kodu: ${response.status}`;
      throw new Error(msg);
    }

    const data = await response.json();
    if (data?.secure_url) {
      secureUrl = data.secure_url;
    }
    if (onProgress) {
      const pct = Math.round(((i + 1) / totalChunks) * 100);
      onProgress(pct, i + 1, totalChunks);
    }
  }

  if (!secureUrl) {
    throw new Error('Cloudinary video bağlantısı döndürmedi.');
  }
  return secureUrl;
};

const handleUploadVideoDoc = async (e: React.FormEvent) => {
  e.preventDefault();
  if (!videoTitle.trim()) {
    setVideoStatus('Hata: Lütfen video / konu başlığını yazın.');
    return;
  }

  if (videoMode === 'link') {
    const cleanedUrl = videoLink.trim();
    if (!cleanedUrl || !/^https?:\/\/.+/i.test(cleanedUrl)) {
      setVideoStatus('Hata: Lütfen https:// ile başlayan geçerli bir video bağlantısı yapıştırın.');
      return;
    }
    setVideoUploading(true);
    setVideoStatus('Video bağlantısı kaydediliyor...');
    try {
      const id = `doc_${Date.now()}`;
      await saveDocToFirebase('documents', id, {
        id,
        title: videoTitle.trim(),
        category: 'Konu Anlatım Videosu',
        type: 'video',
        url: cleanedUrl,
        fileName: `${videoTitle.trim()} (Bağlantı)`,
        teacherNotes: videoTags.trim() || videoTitle.trim(),
        createdAt: new Date().toLocaleDateString('tr-TR'),
        targetStudentIds: [],
      });
      setVideoTitle('');
      setVideoTags('');
      setVideoLink('');
      setVideoStatus('✅ Video bağlantısı başarıyla kaydedildi! Öğrenci bu konuyu sorduğunda AI altında "Konu Anlatımını Aç" kartını gösterecek.');
    } catch (err: any) {
      setVideoStatus(`Hata: ${err?.message || 'Video bağlantısı kaydedilemedi.'}`);
    } finally {
      setVideoUploading(false);
    }
    return;
  }

  if (!videoFile) {
    setVideoStatus('Hata: Lütfen bir video dosyası seçin.');
    return;
  }

  if (videoFile.size > MAX_CLOUDINARY_FREE_VIDEO_BYTES) {
    const mb = (videoFile.size / (1024 * 1024)).toFixed(1);
    setVideoStatus(
      `Hata: Seçtiğin video ${mb} MB. Cloudinary ücretsiz planı en fazla 100 MB video kabul eder. Videoyu küçültüp tekrar yükleyebilir ya da üstteki "Link Ekle (100 MB Üstü)" sekmesinden YouTube (Liste Dışı) / Google Drive bağlantısını ekleyebilirsin.`
    );
    return;
  }

  setVideoUploading(true);
  setVideoProgress(0);
  setVideoStatus('Video parçalara ayrılarak yükleniyor, lütfen sayfayı kapatmayın...');
  try {
    const url = await uploadVideoToCloudinary(videoFile, (pct, part, totalParts) => {
      setVideoProgress(pct);
      setVideoStatus(`Yükleniyor: Parça ${part}/${totalParts} (%${pct})`);
    });
    const id = `doc_${Date.now()}`;
    await saveDocToFirebase('documents', id, {
      id,
      title: videoTitle.trim(),
      category: 'Konu Anlatım Videosu',
      type: 'video',
      url,
      fileName: videoFile.name,
      teacherNotes: videoTags.trim() || videoTitle.trim(),
      createdAt: new Date().toLocaleDateString('tr-TR'),
      targetStudentIds: [],
    });
    setVideoTitle('');
    setVideoTags('');
    setVideoFile(null);
    setVideoProgress(100);
    setVideoStatus('✅ Video başarıyla yüklendi! Öğrenci bu konuyu sorduğunda AI altında "Konu Anlatımını Aç" kartını gösterecek.');
  } catch (err: any) {
    const rawMsg = err?.message || 'Video yüklenemedi.';
    const friendlyMsg = /networkerror|failed to fetch/i.test(rawMsg)
      ? 'Bağlantı kesildi veya sunucu isteği reddetti. Dosya 100 MB sınırını aşıyor olabilir ya da internet bağlantısı kopmuş olabilir.'
      : rawMsg;
    setVideoStatus(`Hata: ${friendlyMsg}`);
  } finally {
    setVideoUploading(false);
  }
};
  
  const handleFetchBulkYoutube = async () => {
    const matches = bulkYoutubeText.match(/https?:\/\/[^\s,;]+/gi) || [];
    const uniqueUrls = Array.from(new Set(matches.map(u => u.trim())));
    if (uniqueUrls.length === 0) {
      setBulkStatus('Hata: Lütfen kutuya en az bir YouTube bağlantısı yapıştırın.');
      return;
    }

    setBulkFetching(true);
    setBulkStatus(`${uniqueUrls.length} linkin başlıkları ve anahtar kelimeleri çekiliyor...`);
    setBulkYoutubeItems([]);

    try {
      const res = await fetch('/api/youtube-meta', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ urls: uniqueUrls })
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData?.error || `Sunucu hatası: ${res.status} (api/youtube-meta.ts dosyasını GitHub'a yüklediğinden emin ol)`);
      }

      const data = await res.json();
      const existingUrls = new Set(
        documents
          .filter(d => d.type === 'video' && d.url)
          .map(d => String(d.url).trim().toLowerCase())
      );

      const rows = (Array.isArray(data?.items) ? data.items : []).map((it: any) => {
        const normUrl = String(it.url || '').trim().toLowerCase();
        const exists = existingUrls.has(normUrl);
        return {
          url: String(it.url || ''),
          videoId: it.videoId || null,
          title: String(it.title || ''),
          keywords: String(it.keywords || ''),
          error: it.error || null,
          selected: !it.error && !exists,
          alreadyExists: exists
        };
      });

      setBulkYoutubeItems(rows);
      const okCount = rows.filter((r: any) => !r.error).length;
      const newCount = rows.filter((r: any) => r.selected).length;
      setBulkStatus(`✅ ${rows.length} linkten ${okCount} tanesinin başlığı çekildi (${newCount} yeni video kayda hazır). İstersen başlık/anahtar kelimeleri düzenleyip kaydedebilirsin.`);
    } catch (err: any) {
      setBulkStatus(`Hata: ${err?.message || 'Başlıklar çekilemedi.'}`);
    } finally {
      setBulkFetching(false);
    }
  };

  const handleSaveBulkYoutube = async () => {
    const toSave = bulkYoutubeItems.filter(it => it.selected && it.title.trim() && it.url.trim());
    if (toSave.length === 0) {
      setBulkStatus('Hata: Kaydedilecek seçili video yok.');
      return;
    }

    setBulkSaving(true);
    let savedCount = 0;
    const today = new Date().toLocaleDateString('tr-TR');

    try {
      for (let i = 0; i < toSave.length; i++) {
        const item = toSave[i];
        setBulkStatus(`Sisteme kaydediliyor: ${i + 1}/${toSave.length} — ${item.title}`);
        const id = `doc_${Date.now()}_${i}`;
        await saveDocToFirebase('documents', id, {
          id,
          title: item.title.trim(),
          category: 'Konu Anlatım Videosu',
          type: 'video',
          url: item.url.trim(),
          fileName: `${item.title.trim()} (YouTube)`,
          teacherNotes: item.keywords.trim() || item.title.trim(),
          createdAt: today,
          targetStudentIds: [],
        });
        savedCount++;
      }

      setBulkStatus(`✅ ${savedCount} konu anlatım videosu tek seferde sisteme eklendi! Öğrenci bu konuları sorduğunda AI doğrudan ilgili videoyu önerecek.`);
      setBulkYoutubeText('');
      setBulkYoutubeItems([]);
    } catch (err: any) {
      setBulkStatus(`Hata: ${savedCount}/${toSave.length} video kaydedildi, sonra hata oluştu: ${err?.message || 'Bilinmeyen hata'}`);
    } finally {
      setBulkSaving(false);
    }
  };

  const handleStudentSubmitHomework = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!submittingAssignmentId) return;
    try {
const files = Array.isArray(studentSubmissionFiles)
  ? studentSubmissionFiles
  : [];

const uploadedPhotoUrls = await Promise.all(
  files.map(file => uploadToCloudinary(file))
);
    const updated = assignments.map(assign => {
      if (assign.id === submittingAssignmentId) {
        return {
          ...assign,
          status: 'Tamamlandı' as const,
          submissionUrl: studentSubmissionUrl,
          submissionFiles: uploadedPhotoUrls,
          studentNotes: studentSubmissionNotes || 'Ödev tamamlandı.',
          submittedAt: new Date().toLocaleString('tr-TR')
        };
      }
      return assign;
    });
    setAssignments(updated);
    
const submittedObj = updated.find(a => a.id === submittingAssignmentId);
    if (submittedObj) {
      await saveDocToFirebase("assignments", submittedObj.id, submittedObj);
      const photoInfo = uploadedPhotoUrls.length > 0 ? ` (${uploadedPhotoUrls.length} fotoğraf eklendi)` : '';
      const noteInfo = studentSubmissionNotes ? ` — Not: ${studentSubmissionNotes}` : '';
      notifyTelegram(
        '✅ Ödevini Tamamladı',
        currentStudentUser?.name || 'Öğrenci',
        `"${submittedObj.title}"${photoInfo}${noteInfo}`
      );
    } 

    setSubmittingAssignmentId(null);
    setStudentSubmissionUrl('');
    setStudentSubmissionNotes('');
    alert('Özetiniz başarıyla öğretmeninize iletildi!');
      } catch (error) {
  console.error(error);
  alert(
    `Fotoğraf gönderilemedi: ${
      error instanceof Error ? error.message : 'Bilinmeyen hata'
    }`
  );
}
  };

  const insertSampleGoogleDoc = (type: string) => {
    if (type === 'doc') {
      setDocUrl('https://docs.google.com/document/d/1BxiMVs0XRA5nFMdKvBdBZjgmUU96GPCE5AOPxXBXw7k/edit');
      if(!docTitle) setDocTitle('Matematik Konu Özeti');
    } else if (type === 'video') {
      setDocUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
      if(!docTitle) setDocTitle('Fizik Anlatım Videosu');
    } else if (type === 'exam') {
      setExamUrl('https://docs.google.com/forms/d/e/1FAIpQLSfB_vEorI1L73A_DzkBvGQD_M2YV6m8A/viewform');
      if(!examTitle) setExamTitle('AYT Matematik Denemesi');
    }
  };

  const getLinkedStudents = (parent: Parent): Student[] => {
    return students.filter(s => parent.linkedStudentIds.includes(s.id));
  };

  const getStudentPerformance = (studentId: string) => {
    const studentAssignments = assignments.filter(a => a.studentId === studentId || a.studentId === 'all');
    const done = studentAssignments.filter(a => a.status === 'Tamamlandı').length;
    const pending = studentAssignments.filter(a => a.status === 'Bekliyor').length;
    const total = done + pending;
    const percentage = total > 0 ? Math.round((done / total) * 100) : 0;
    return { done, pending, total, percentage };
  };

  const mobileUploadId = typeof window !== 'undefined'
    ? new URLSearchParams(window.location.search).get('mobileUpload')
    : null;
  if (mobileUploadId) {
    return <MobileUploadPage sessionId={mobileUploadId} />;
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 text-slate-100 font-sans selection:bg-amber-500 selection:text-slate-950">
      
      {/* HEADER WITH FIREBASE STATUS */}
      <header className="border-b border-white/10 bg-slate-950/60 backdrop-blur-xl sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3 cursor-pointer" onClick={() => { setCurrentRole('guest'); setCurrentStudentUser(null); setCurrentParentUser(null); }}>
            <span className="text-xl sm:text-2xl font-black tracking-tight text-white">
              DERSLİKE
            </span>
            <span className="hidden sm:inline-block h-5 w-px bg-slate-700/80" />
            <span className="hidden sm:inline-block text-xs font-medium text-slate-400 tracking-wide">
              Türkçe • Ahmet Şahin
            </span>
          </div>

          <div className="flex items-center space-x-3">
            <div className={`hidden sm:inline-flex items-center gap-2 px-3 py-1 rounded-full text-[11px] font-bold border ${firebaseStatus === 'Aktif (Canlı)' ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30' : 'bg-amber-500/10 text-amber-300 border-amber-500/30'}`}>
              <span className={`w-2 h-2 rounded-full ${firebaseStatus === 'Aktif (Canlı)' ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400 animate-pulse'}`} />
              <span>{firebaseStatus === 'Aktif (Canlı)' ? 'Canlı' : 'Bağlanıyor'}</span>
            </div>

            {currentRole === 'teacher' && (
              <div className="flex items-center space-x-3 bg-gradient-to-r from-amber-500/20 to-orange-500/20 border border-amber-500/30 px-3 py-1.5 rounded-lg">
                <span className="inline-block w-2 h-2 rounded-full bg-amber-400 animate-pulse"></span>
                <span className="text-xs font-semibold text-amber-300 flex items-center space-x-1">
                  <Shield className="h-3 w-3" />
                  <span>Öğretmen</span>
                </span>
                <button onClick={() => setCurrentRole('guest')} className="text-slate-400 hover:text-white transition-colors text-xs flex items-center space-x-1 pl-2 border-l border-slate-600">
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Çıkış</span>
                </button>
              </div>
            )}

            {currentRole === 'student' && currentStudentUser && (
              <div className="flex items-center space-x-3 bg-gradient-to-r from-emerald-500/20 to-teal-500/20 border border-emerald-500/30 px-3 py-1.5 rounded-lg">
                <div className="w-5 h-5 rounded-full bg-gradient-to-br from-emerald-400 to-teal-400 text-white text-[10px] font-bold flex items-center justify-center">
                  {currentStudentUser.name.charAt(0)}
                </div>
                <span className="text-xs font-semibold text-emerald-300">{currentStudentUser.name}</span>
                <button onClick={() => { if (currentStudentUser) notifyTelegram('🔴 Sistemden Çıkış Yaptı', currentStudentUser.name); setCurrentRole('guest'); setCurrentStudentUser(null); }} className="text-slate-400 hover:text-white transition-colors text-xs flex items-center space-x-1 pl-2 border-l border-slate-600">
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Çıkış</span>
                </button>
              </div>
            )}

            {currentRole === 'parent' && currentParentUser && (
              <div className="flex items-center space-x-3 bg-gradient-to-r from-rose-500/20 to-pink-500/20 border border-rose-500/30 px-3 py-1.5 rounded-lg">
                <div className="w-5 h-5 rounded-full bg-gradient-to-br from-rose-400 to-pink-400 text-white text-[10px] font-bold flex items-center justify-center">
                  <Heart className="h-3 w-3" />
                </div>
                <span className="text-xs font-semibold text-rose-300">{currentParentUser.name}</span>
                <button onClick={() => { setCurrentRole('guest'); setCurrentParentUser(null); }} className="text-slate-400 hover:text-white transition-colors text-xs flex items-center space-x-1 pl-2 border-l border-slate-600">
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Çıkış</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* MAIN */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        
        {/* GUEST / LOGIN SCREEN */}
        {currentRole === 'guest' && (
          <div className="relative max-w-6xl mx-auto py-8 sm:py-14 px-1">
            <LoginBackdrop />

            <style>{`
              .derslike-auth-input:-webkit-autofill,
              .derslike-auth-input:-webkit-autofill:hover,
              .derslike-auth-input:-webkit-autofill:focus {
                -webkit-text-fill-color: #f8fafc !important;
                -webkit-box-shadow: 0 0 0px 1000px #0f172a inset !important;
                transition: background-color 5000s ease-in-out 0s;
              }
            `}</style>

            <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
              {/* SOL TARAF: MARKA, BAŞLIK VE ÖZELLİK ROZETLERİ */}
              <div className="lg:col-span-7 space-y-6 text-center lg:text-left">
                <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/5 border border-white/10 text-xs font-semibold text-slate-300 backdrop-blur">
                  <Sparkles className="h-3.5 w-3.5 text-amber-400" />
                  <span>Türkçe • Ahmet Şahin</span>
                </div>

                <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black tracking-tight text-white leading-[1.1]">
                  Öğrenmenin{' '}
                  <br className="hidden sm:block" />
                  <span className="bg-gradient-to-r from-amber-400 via-pink-400 to-purple-400 bg-clip-text text-transparent">
                    En Akıllı Yolu
                  </span>
                </h1>

                <p className="text-slate-300/85 text-base sm:text-lg max-w-xl mx-auto lg:mx-0 leading-relaxed">
                  Yapay zeka destekli çalışma arkadaşı, ödev takibi, konu anlatım videoları ve veli bilgilendirmesi tek bir sade panelde.
                </p>

                {/* İkinci görseldeki gibi katmanlı cam kart vitrini */}
                <div className="relative mx-auto lg:mx-0 max-w-md h-56 sm:h-52 pt-4 select-none">
                  {/* Arka cam panel */}
                  <div className="absolute inset-x-6 top-6 bottom-2 rounded-3xl bg-white/[0.04] border border-white/10 backdrop-blur-md shadow-2xl p-6 flex flex-col justify-end">
                    <div className="space-y-2.5 w-36 opacity-55">
                      <div className="h-2 rounded-full bg-white/25 w-full" />
                      <div className="h-2 rounded-full bg-white/20 w-4/5" />
                      <div className="h-2 rounded-full bg-white/15 w-3/5" />
                    </div>
                  </div>

                  {/* Üst sol yüzen AI Asistan kartı */}
                  <div className="absolute left-0 top-10 sm:top-9 right-16 bg-slate-900/75 border border-white/15 backdrop-blur-xl rounded-2xl px-4 py-3.5 shadow-xl flex items-start gap-3">
                    <div className="w-8 h-8 rounded-xl bg-purple-500/20 border border-purple-400/30 flex items-center justify-center shrink-0">
                      <Sparkles className="h-4 w-4 text-purple-300" />
                    </div>
                    <div className="text-left min-w-0">
                      <p className="text-[11px] font-semibold text-slate-400">AI Çalışma Arkadaşı:</p>
                      <p className="text-xs sm:text-sm font-bold text-white leading-snug">Bugün hangi konuyu çalışıyoruz?</p>
                    </div>
                  </div>

                  {/* Sağ üst küçük kitap ikonu kutusu */}
                  <div className="absolute right-2 top-3 w-12 h-12 rounded-2xl bg-slate-900/70 border border-amber-400/25 backdrop-blur-xl flex items-center justify-center shadow-lg">
                    <BookOpen className="h-5 w-5 text-amber-300" />
                  </div>

                  {/* Sol alt küçük kep ikonu kutusu */}
                  <div className="absolute left-2 bottom-0 w-12 h-12 rounded-2xl bg-slate-900/70 border border-sky-400/25 backdrop-blur-xl flex items-center justify-center shadow-lg">
                    <GraduationCap className="h-5 w-5 text-sky-300" />
                  </div>

                  {/* Sağ alt yüzen Karekodla Ödev / Video kartı */}
                  <div className="absolute right-0 bottom-0 bg-slate-900/80 border border-white/15 backdrop-blur-xl rounded-2xl px-4 py-3 shadow-xl flex items-center gap-3">
                    <div className="relative w-10 h-10 flex items-center justify-center shrink-0">
                      <svg viewBox="0 0 36 36" className="w-10 h-10 -rotate-90">
                        <circle cx="18" cy="18" r="15" fill="none" stroke="rgba(148,163,184,0.2)" strokeWidth="3.5" />
                        <circle cx="18" cy="18" r="15" fill="none" stroke="#34d399" strokeWidth="3.5" strokeDasharray="79 95" strokeLinecap="round" />
                      </svg>
                      <Check className="h-4 w-4 text-emerald-300 absolute" />
                    </div>
                    <div className="text-left">
                      <p className="text-[11px] font-semibold text-slate-400 leading-tight">Karekodla Ödev</p>
                      <p className="text-sm font-black text-white leading-tight mt-0.5">&amp; Konu Videoları</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* SAĞ TARAF: 3D EĞİLEN CAM GİRİŞ KARTI + BAYKUŞ MASKOT */}
              <div className="lg:col-span-5">
                <TiltCard className="bg-slate-950/75 backdrop-blur-xl border border-white/10 rounded-3xl p-6 sm:p-8 shadow-2xl overflow-hidden">
                  <div className="pointer-events-none absolute -top-24 -right-24 w-56 h-56 rounded-full bg-emerald-500/10 blur-3xl" />
                  <div className="pointer-events-none absolute -bottom-24 -left-24 w-56 h-56 rounded-full bg-amber-500/10 blur-3xl" />

                  <div className="relative z-20 space-y-5">
                    <div className="text-center space-y-1">
                      <OwlMascot coverEyes={isPasswordFocused} />
                      <h2 className="text-2xl font-black text-white tracking-tight">Giriş Yap</h2>
                      <p className="text-xs text-slate-400">Rolünü seç ve bilgilerinle panele ulaş</p>
                    </div>

                    {/* Rol Sekmeleri */}
                    <div className="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-slate-900/90 border border-slate-800">
                      <button
                        type="button"
                        onClick={() => { setLoginRoleTab('student'); setIsPasswordFocused(false); }}
                        className={`py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                          loginRoleTab === 'student'
                            ? 'bg-emerald-500 text-slate-950 shadow-lg'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        Öğrenci
                      </button>
                      <button
                        type="button"
                        onClick={() => { setLoginRoleTab('teacher'); setIsPasswordFocused(false); }}
                        className={`py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                          loginRoleTab === 'teacher'
                            ? 'bg-amber-500 text-slate-950 shadow-lg'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        Öğretmen
                      </button>
                      <button
                        type="button"
                        onClick={() => { setLoginRoleTab('parent'); setIsPasswordFocused(false); }}
                        className={`py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                          loginRoleTab === 'parent'
                            ? 'bg-rose-500 text-white shadow-lg'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        Veli
                      </button>
                    </div>

                    {/* ÖĞRENCİ FORMU */}
                    {loginRoleTab === 'student' && (
                      <form onSubmit={handleStudentLogin} className="space-y-4">
                        {loginError && (
                          <div className="p-3 text-xs bg-rose-500/10 border border-rose-500/30 text-rose-300 rounded-xl">
                            {loginError}
                          </div>
                        )}
                        <div className="space-y-1.5">
                          <label className="block text-xs font-semibold text-slate-300">Kullanıcı Adı</label>
                          <input
                            type="text"
                            value={studentLoginUser}
                            onChange={(e) => setStudentLoginUser(e.target.value)}
                            placeholder="Kullanıcı adını gir"
                            className="derslike-auth-input w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-3 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-400 transition-colors"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <label className="block text-xs font-semibold text-slate-300">Şifre</label>
                          <input
                            type="password"
                            value={studentLoginPass}
                            onFocus={() => setIsPasswordFocused(true)}
                            onBlur={() => setIsPasswordFocused(false)}
                            onChange={(e) => setStudentLoginPass(e.target.value)}
                            placeholder="••••••••"
                            className="derslike-auth-input w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-3 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-400 transition-colors"
                          />
                        </div>
                        <MagneticButton
                          type="submit"
                          className="w-full bg-gradient-to-r from-emerald-500 to-teal-500 hover:brightness-110 text-slate-950 font-black py-3 px-4 rounded-xl shadow-lg shadow-emerald-500/20 flex items-center justify-center gap-2 cursor-pointer text-sm"
                        >
                          <span>Öğrenci Girişi</span>
                          <ArrowRight className="h-4 w-4" />
                        </MagneticButton>
                      </form>
                    )}

                    {/* ÖĞRETMEN FORMU */}
                    {loginRoleTab === 'teacher' && (
                      <form onSubmit={handleTeacherLogin} className="space-y-4">
                        {teacherError && (
                          <div className="p-3 text-xs bg-rose-500/10 border border-rose-500/30 text-rose-300 rounded-xl flex items-center gap-2">
                            <AlertTriangle className="h-4 w-4 shrink-0" />
                            <span>{teacherError}</span>
                          </div>
                        )}
                        <div className="space-y-1.5">
                          <label className="block text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                            <Lock className="h-3.5 w-3.5 text-amber-400" />
                            <span>Öğretmen Şifresi</span>
                          </label>
                          <input
                            type="password"
                            value={teacherPass}
                            onFocus={() => setIsPasswordFocused(true)}
                            onBlur={() => setIsPasswordFocused(false)}
                            onChange={(e) => setTeacherPass(e.target.value)}
                            placeholder="••••••••"
                            className="derslike-auth-input w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-3 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400 transition-colors"
                          />
                        </div>
                        <MagneticButton
                          type="submit"
                          className="w-full bg-gradient-to-r from-amber-500 to-orange-500 hover:brightness-110 text-slate-950 font-black py-3 px-4 rounded-xl shadow-lg shadow-amber-500/20 flex items-center justify-center gap-2 cursor-pointer text-sm"
                        >
                          <span>Öğretmen Girişi</span>
                          <ArrowRight className="h-4 w-4" />
                        </MagneticButton>
                      </form>
                    )}

                    {/* VELİ FORMU */}
                    {loginRoleTab === 'parent' && (
                      <form onSubmit={handleParentLogin} className="space-y-4">
                        {parentLoginError && (
                          <div className="p-3 text-xs bg-rose-500/10 border border-rose-500/30 text-rose-300 rounded-xl">
                            {parentLoginError}
                          </div>
                        )}
                        <div className="space-y-1.5">
                          <label className="block text-xs font-semibold text-slate-300">Kullanıcı Adı</label>
                          <input
                            type="text"
                            value={parentLoginUser}
                            onChange={(e) => setParentLoginUser(e.target.value)}
                            placeholder="Kullanıcı adını gir"
                            className="derslike-auth-input w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-3 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-rose-400 transition-colors"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <label className="block text-xs font-semibold text-slate-300">Şifre</label>
                          <input
                            type="password"
                            value={parentLoginPass}
                            onFocus={() => setIsPasswordFocused(true)}
                            onBlur={() => setIsPasswordFocused(false)}
                            onChange={(e) => setParentLoginPass(e.target.value)}
                            placeholder="••••••••"
                            className="derslike-auth-input w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-3 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-rose-400 transition-colors"
                          />
                        </div>
                        <MagneticButton
                          type="submit"
                          className="w-full bg-gradient-to-r from-rose-500 to-pink-500 hover:brightness-110 text-white font-black py-3 px-4 rounded-xl shadow-lg shadow-rose-500/20 flex items-center justify-center gap-2 cursor-pointer text-sm"
                        >
                          <span>Veli Girişi</span>
                          <ArrowRight className="h-4 w-4" />
                        </MagneticButton>
                      </form>
                    )}
                  </div>
                </TiltCard>
              </div>
            </div>
          </div>
        )}

        {/* TEACHER DASHBOARD */}
        {currentRole === 'teacher' && (
          <div className="space-y-8">
            <div className="bg-slate-950/60 p-1.5 rounded-2xl border border-white/10 flex flex-wrap gap-1 backdrop-blur-xl shadow-xl">
              <button data-ai-tab="dashboard" onClick={() => setTeacherTab('dashboard')} className={`px-3 py-2 rounded-lg text-xs font-bold transition-all flex items-center space-x-1.5 ${teacherTab === 'dashboard' ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow' : 'text-slate-400 hover:text-white hover:bg-slate-800'}`}>
                <TrendingUp className="h-4 w-4" /><span>Genel Analiz</span>
              </button>
              <button data-ai-tab="students" onClick={() => setTeacherTab('students')} className={`px-3 py-2 rounded-lg text-xs font-bold transition-all flex items-center space-x-1.5 ${teacherTab === 'students' ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow' : 'text-slate-400 hover:text-white hover:bg-slate-800'}`}>
                <UserPlus className="h-4 w-4" /><span>Öğrenciler ({students.length})</span>
              </button>
              <button data-ai-tab="parents" onClick={() => setTeacherTab('parents')} className={`px-3 py-2 rounded-lg text-xs font-bold transition-all flex items-center space-x-1.5 ${teacherTab === 'parents' ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow' : 'text-slate-400 hover:text-white hover:bg-slate-800'}`}>
                <Users className="h-4 w-4" /><span>Veliler ({parents.length})</span>
              </button>
              <button data-ai-tab="documents" onClick={() => setTeacherTab('documents')} className={`px-3 py-2 rounded-lg text-xs font-bold transition-all flex items-center space-x-1.5 ${teacherTab === 'documents' ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow' : 'text-slate-400 hover:text-white hover:bg-slate-800'}`}>
                <FileText className="h-4 w-4" /><span>Dokümanlar ({nonVideoDocs.length})</span>
              </button>
              <button data-ai-tab="assignments" onClick={() => setTeacherTab('assignments')} className={`px-3 py-2 rounded-lg text-xs font-bold transition-all flex items-center space-x-1.5 ${teacherTab === 'assignments' ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow' : 'text-slate-400 hover:text-white hover:bg-slate-800'}`}>
                <ClipboardList className="h-4 w-4" /><span>Ödev & Sınav</span>
              </button>
              <button data-ai-tab="summaries" onClick={() => setTeacherTab('summaries')} className={`px-3 py-2 rounded-lg text-xs font-bold transition-all flex items-center space-x-1.5 ${teacherTab === 'summaries' ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow' : 'text-slate-400 hover:text-white hover:bg-slate-800'}`}>
                <FileCheck className="h-4 w-4" /><span>Ödevler</span>
              </button>
              <button data-ai-tab="calendar" onClick={() => setTeacherTab('calendar')} className={`px-3 py-2 rounded-lg text-xs font-bold transition-all flex items-center space-x-1.5 ${teacherTab === 'calendar' ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow' : 'text-slate-400 hover:text-white hover:bg-slate-800'}`}>
                <CalendarDays className="h-4 w-4" /><span>Takvim</span>
              </button>
              <button data-ai-tab="aiLogs" onClick={() => setTeacherTab('aiLogs')} className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-all flex items-center space-x-1.5 ${teacherTab === 'aiLogs' ? 'bg-gradient-to-r from-emerald-500 via-teal-500 to-amber-500 text-slate-950 shadow-lg' : 'text-slate-300 hover:text-white hover:bg-slate-800'}`}>
                <Sparkles className="h-4 w-4" />
                <span>Çalışma Arkadaşı Yönetim</span>
                <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-black ${teacherTab === 'aiLogs' ? 'bg-slate-950/25 text-slate-950' : 'bg-emerald-500/20 text-emerald-300'}`}>
                  {aiLogs.length}
                </span>
              </button>
            </div>

            {teacherTab === 'dashboard' && (
              <div className="space-y-8 animate-fadeIn">
                <div className="grid grid-cols-2 lg:grid-cols-5 gap-3.5">
                  <div className="relative overflow-hidden bg-slate-950/65 backdrop-blur-xl p-5 rounded-2xl border border-white/10 hover:border-amber-400/40 transition-colors space-y-1.5 shadow-lg">
                    <div className="absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-amber-500 to-orange-400" />
                    <span className="text-slate-400 text-[11px] font-semibold uppercase tracking-wide">Öğrenci</span>
                    <p className="text-3xl font-black text-white">{students.length}</p>
                  </div>
                  <div className="relative overflow-hidden bg-slate-950/65 backdrop-blur-xl p-5 rounded-2xl border border-white/10 hover:border-rose-400/40 transition-colors space-y-1.5 shadow-lg">
                    <div className="absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-rose-500 to-pink-400" />
                    <span className="text-slate-400 text-[11px] font-semibold uppercase tracking-wide">Veli</span>
                    <p className="text-3xl font-black text-white">{parents.length}</p>
                  </div>
                  <div className="relative overflow-hidden bg-slate-950/65 backdrop-blur-xl p-5 rounded-2xl border border-white/10 hover:border-sky-400/40 transition-colors space-y-1.5 shadow-lg">
                    <div className="absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-sky-500 to-cyan-400" />
                    <span className="text-slate-400 text-[11px] font-semibold uppercase tracking-wide">Doküman</span>
                    <p className="text-3xl font-black text-white">{nonVideoDocs.length}</p>
                  </div>
                  <div className="relative overflow-hidden bg-slate-950/65 backdrop-blur-xl p-5 rounded-2xl border border-white/10 hover:border-emerald-400/40 transition-colors space-y-1.5 shadow-lg">
                    <div className="absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-emerald-500 to-teal-400" />
                    <span className="text-slate-400 text-[11px] font-semibold uppercase tracking-wide">Teslim Edilen</span>
                    <p className="text-3xl font-black text-white">{assignments.filter(a => a.status === 'Tamamlandı').length}</p>
                  </div>
                  <div className="relative overflow-hidden bg-slate-950/65 backdrop-blur-xl p-5 rounded-2xl border border-white/10 hover:border-purple-400/40 transition-colors space-y-1.5 shadow-lg">
                    <div className="absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-purple-500 to-violet-400" />
                    <span className="text-slate-400 text-[11px] font-semibold uppercase tracking-wide">Takvim Dersi</span>
                    <p className="text-3xl font-black text-white">{events.length}</p>
                  </div>
                </div>

                <div className="bg-slate-950/65 p-5 sm:p-6 rounded-2xl border border-cyan-500/25 space-y-4 backdrop-blur-xl shadow-xl">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-lg font-bold text-white flex items-center space-x-2">
                      <Sparkles className="h-5 w-5 text-cyan-400" />
                      <span>Duyurular</span>
                    </h3>
                    <span className="text-[11px] text-cyan-300 font-semibold bg-cyan-500/10 border border-cyan-500/25 px-2.5 py-0.5 rounded-full">
                      {announcements.length} yayınlı
                    </span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                    <input
                      type="text"
                      value={newAnnTitle}
                      onChange={(e) => setNewAnnTitle(e.target.value)}
                      placeholder="Duyuru başlığı (ör. Hafta Sonu Deneme)"
                      className="md:col-span-4 bg-slate-900/90 border border-white/10 focus:border-cyan-400/60 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none"
                    />
                    <input
                      type="text"
                      value={newAnnMessage}
                      onChange={(e) => setNewAnnMessage(e.target.value)}
                      placeholder="Öğrencilere göstermek istediğiniz duyuru mesajı..."
                      className="md:col-span-6 bg-slate-900/90 border border-white/10 focus:border-cyan-400/60 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        const title = newAnnTitle.trim();
                        const message = newAnnMessage.trim();
                        if (!title && !message) return;
                        const id = `ann_${Date.now()}`;
                        const item = {
                          id,
                          title: title || 'Duyuru',
                          message,
                          createdAt: new Date().toLocaleDateString('tr-TR'),
                          timestamp: Date.now(),
                        };
                        await saveDocToFirebase('announcements', id, item);
                        setAnnouncements(prev => [item, ...prev]);
                        setNewAnnTitle('');
                        setNewAnnMessage('');
                      }}
                      className="md:col-span-2 bg-gradient-to-r from-cyan-500 to-teal-500 hover:brightness-110 text-slate-950 font-black text-xs px-4 py-2.5 rounded-xl cursor-pointer transition-all"
                    >
                      Yayınla
                    </button>
                  </div>
                  {announcements.length > 0 && (
                    <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                      {announcements.map((ann) => (
                        <div key={ann.id} className="flex items-start justify-between gap-3 p-3 bg-slate-900/80 border border-white/10 rounded-xl">
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-white">{ann.title} <span className="text-[10px] font-normal text-slate-400 ml-1.5">{ann.createdAt}</span></p>
                            {ann.message && <p className="text-[11px] text-slate-300 mt-0.5 leading-relaxed">{ann.message}</p>}
                          </div>
                          <button
                            type="button"
                            onClick={async () => {
                              await deleteDocFromFirebase('announcements', ann.id);
                              setAnnouncements(prev => prev.filter(x => x.id !== ann.id));
                            }}
                            className="text-[11px] font-bold text-rose-400 hover:text-rose-300 px-2 py-1 rounded-lg hover:bg-rose-500/10 shrink-0 cursor-pointer"
                          >
                            Sil
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="bg-slate-950/80 p-6 rounded-2xl border border-slate-700/50 space-y-4 backdrop-blur">
                  <h3 className="text-lg font-bold text-white flex items-center space-x-2">
                    <BarChart3 className="h-5 w-5 text-amber-400" />
                    <span>Öğrenci Performans Analizi</span>
                  </h3>
                  {students.length === 0 ? (
                    <div className="text-center py-12 border border-dashed border-slate-700 rounded-xl">
                      <UserPlus className="h-8 w-8 text-slate-600 mx-auto" />
                      <p className="text-sm text-slate-400 mt-2">Henüz öğrenci kaydedilmemiş.</p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {students.map(student => {
                        const perf = getStudentPerformance(student.id);
                        const linkedParent = parents.find(p => p.linkedStudentIds.includes(student.id));
                        return (
                          <div key={student.id} className="p-4 bg-gradient-to-r from-slate-900 to-slate-800 rounded-xl border border-slate-700 space-y-2">
                            <div className="flex items-center justify-between text-xs">
                              <div className="flex items-center space-x-2">
                                <div className="w-6 h-6 rounded-md bg-gradient-to-br from-amber-400 to-orange-400 text-slate-950 font-bold flex items-center justify-center text-[10px]">
                                  {student.name.charAt(0)}
                                </div>
                                <span className="font-bold text-white">{student.name}</span>
                                <span className="text-[11px] text-slate-500">(@{student.username})</span>
                                {linkedParent && (
                                  <span className="text-[10px] bg-rose-500/20 text-rose-400 px-1.5 py-0.5 rounded border border-rose-500/30 flex items-center space-x-1">
                                    <Heart className="h-2.5 w-2.5" />
                                    <span>{linkedParent.name}</span>
                                  </span>
                                )}
                              </div>
                              <div className="text-right space-x-2">
                                <span className="text-xs text-emerald-400 font-mono">{perf.done} Tamamlandı</span>
                                <span className="text-xs text-slate-400 font-mono">/ {perf.total}</span>
                              </div>
                            </div>
                            <div className="w-full bg-slate-900 rounded-full h-3 overflow-hidden border border-slate-700">
                              <div className="bg-gradient-to-r from-amber-500 via-pink-500 to-purple-500 h-full rounded-full transition-all duration-500" style={{ width: `${Math.max(perf.percentage, 3)}%` }}></div>
                            </div>
                            <div className="flex justify-between text-[10px] text-slate-500">
                              <span>Başarı Oranı: %{perf.percentage}</span>
                              <span>{perf.percentage === 100 ? '🔥 Eksiksiz' : perf.percentage > 50 ? '👍 İyi' : '⚠️ Takip'}</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}

            {teacherTab === 'students' && (
              <div className="space-y-6 bg-slate-950/80 p-6 rounded-2xl border border-slate-700/50 backdrop-blur">
                <div>
                  <h3 className="text-xl font-bold text-white flex items-center space-x-2">
                    <UserPlus className="h-5 w-5 text-amber-400" />
                    <span>Öğrenci Kayıt ve Firebase Senkronizasyonu</span>
                    <button type="button" onClick={createAllLogins} className="text-xs border border-slate-600 rounded px-2 py-1">1) Girişleri oluştur</button>
                    <button type="button" onClick={removePlainPasswords} className="text-xs border border-slate-600 rounded px-2 py-1">2) Düz şifreleri taşı</button>
                  </h3>
                </div>
                <form onSubmit={handleAddStudent} className="p-4 bg-slate-900 rounded-xl border border-slate-700 grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
                  <div>
                    <label className="block text-xs font-bold text-slate-300 uppercase tracking-wide mb-1.5">Ad Soyad</label>
                    <input data-ai-field="student-name" type="text" value={newStudentName} onChange={(e) => setNewStudentName(e.target.value)} placeholder="Ahmet Yılmaz" className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-amber-500" />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-300 uppercase tracking-wide mb-1.5">Kullanıcı Adı</label>
                    <input data-ai-field="student-user" type="text" value={newStudentUser} onChange={(e) => setNewStudentUser(e.target.value)} placeholder="ahmet123" className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-amber-500" />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-300 uppercase tracking-wide mb-1.5">Şifre</label>
                    <input data-ai-field="student-pass" type="text" value={newStudentPass} onChange={(e) => setNewStudentPass(e.target.value)} placeholder="987654" className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-amber-500" />
                  </div>
                  <div>
                    <button data-ai-submit="student" type="submit" className="w-full bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-slate-950 font-bold px-4 py-2 rounded-lg text-xs cursor-pointer">Veritabanına Ekle</button>
                  </div>
                </form>

                <div className="space-y-3">
                  <h4 className="text-sm font-bold text-slate-300">Öğrenciler ({students.length})</h4>
                  {students.length === 0 ? (
                    <div className="p-8 text-center text-slate-500 bg-slate-900/50 rounded-xl border border-dashed border-slate-700 text-xs">Henüz öğrenci yok.</div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs text-slate-300 bg-slate-900 rounded-xl overflow-hidden border border-slate-700">
                        <thead className="bg-slate-950 text-slate-400 uppercase tracking-wider text-[10px] border-b border-slate-700">
                          <tr>
                            <th className="p-3">Ad Soyad</th>
                            <th className="p-3">Kullanıcı Adı</th>
                            <th className="p-3">Şifre</th>
                            <th className="p-3">Bağlı Veli</th>
                            <th className="p-3">Öğrenci Hakkında Not</th>
                            <th className="p-3 text-right">Eylem</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-700">
                          {students.map(s => {
                            const linkedParent = parents.find(p => p.linkedStudentIds.includes(s.id));
                            return (
                              <tr key={s.id} className="hover:bg-slate-950/50 transition-colors">
                                <td className="p-3 font-bold text-white flex items-center space-x-2">
                                  <div className="w-5 h-5 rounded bg-gradient-to-br from-amber-400 to-orange-400 text-slate-950 font-bold flex items-center justify-center text-[9px]">{s.name.charAt(0)}</div>
                                  <span>{s.name}</span>
                                </td>
                                <td className="p-3 font-mono text-amber-300">{s.username}</td>
                                <td className="p-3 font-mono text-slate-300">{s.passwordHash}</td>
                                <td className="p-3">
                                  {linkedParent ? <span className="text-[10px] bg-rose-500/20 text-rose-400 px-1.5 py-0.5 rounded border border-rose-500/30">{linkedParent.name}</span> : <span className="text-[10px] text-slate-500">-</span>}
                                </td>
                                <td className="p-3">
                                  {editingStudentId === s.id ? (
                                    <div className="flex items-center space-x-2">
                                      <input type="text" value={editNotesValue} onChange={(e) => setEditNotesValue(e.target.value)} className="bg-slate-950 text-xs text-white px-2 py-1 rounded border border-slate-600 w-48 focus:outline-none" />
                                      <button onClick={() => handleUpdateStudentNotes(s.id)} className="text-emerald-400 hover:text-emerald-300 font-bold"><Save className="h-4 w-4 inline" /></button>
                                      <button onClick={() => { setEditingStudentId(null); setEditNotesValue(''); }} className="text-slate-400 hover:text-white"><X className="h-4 w-4 inline" /></button>
                                    </div>
                                  ) : (
                                    <div className="flex items-center space-x-2">
                                      <span className="text-xs text-slate-400 truncate max-w-xs">{s.teacherNotes || 'Not yazılmamış'}</span>
                                      <button onClick={() => { setEditingStudentId(s.id); setEditNotesValue(s.teacherNotes || ''); }} className="text-amber-400 hover:text-amber-300"><PenLine className="h-3.5 w-3.5" /></button>
                                    </div>
                                  )}
                                </td>
                                <td className="p-3 text-right">
                                  <button onClick={() => handleDeleteStudent(s.id)} className="text-rose-400 hover:text-rose-300 p-1 rounded hover:bg-rose-500/10 cursor-pointer"><Trash2 className="h-4 w-4 inline" /></button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            )}

            {teacherTab === 'parents' && (
              <div className="space-y-6 bg-slate-950/80 p-6 rounded-2xl border border-slate-700/50 backdrop-blur">
                <div>
                  <h3 className="text-xl font-bold text-white flex items-center space-x-2">
                    <Users className="h-5 w-5 text-rose-400" />
                    <span>Veli Kayıt ve Öğrenci Eşleştirme</span>
                  </h3>
                </div>
                <form onSubmit={handleAddParent} className="p-4 bg-slate-900 rounded-xl border border-slate-700 space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-300 uppercase tracking-wide mb-1.5">Ad Soyad</label>
                      <input data-ai-field="parent-name" type="text" value={newParentName} onChange={(e) => setNewParentName(e.target.value)} placeholder="Ayşe Yılmaz" className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-rose-500" />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-300 uppercase tracking-wide mb-1.5">Kullanıcı Adı</label>
                      <input data-ai-field="parent-user" type="text" value={newParentUser} onChange={(e) => setNewParentUser(e.target.value)} placeholder="veli_ayse" className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-rose-500" />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-300 uppercase tracking-wide mb-1.5">Şifre</label>
                      <input data-ai-field="parent-pass" type="text" value={newParentPass} onChange={(e) => setNewParentPass(e.target.value)} placeholder="veli123" className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-rose-500" />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-300 uppercase tracking-wide mb-2">Eşleştirilecek Öğrenciler</label>
                    {students.length === 0 ? (
                      <p className="text-xs text-slate-500 bg-slate-950 p-3 rounded-lg border border-slate-700">Önce öğrenci kaydedin.</p>
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        {students.map(s => (
                          <button key={s.id} type="button" onClick={() => toggleParentStudentLink(s.id)} className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${newParentLinkedStudents.includes(s.id) ? 'bg-gradient-to-r from-rose-500 to-pink-500 text-white border-rose-500' : 'bg-slate-950 text-slate-300 border-slate-700 hover:border-rose-500/50'}`}>
                            {newParentLinkedStudents.includes(s.id) && '✓ '}{s.name}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="text-right">
                    <button data-ai-submit="parent" type="submit" className="bg-gradient-to-r from-rose-500 to-pink-500 hover:from-rose-600 hover:to-pink-600 text-white font-bold px-6 py-2 rounded-lg text-xs transition-colors cursor-pointer">Firebase'e Kaydet</button>
                  </div>
                </form>

                <div className="space-y-3">
                  <h4 className="text-sm font-bold text-slate-300">Veliler ({parents.length})</h4>
                  {parents.length === 0 ? (
                    <div className="p-8 text-center text-slate-500 bg-slate-900/50 rounded-xl border border-dashed border-slate-700 text-xs">Henüz veli yok.</div>
                  ) : (
                    <div className="space-y-3">
                      {parents.map(p => {
                        const linkedStudents = getLinkedStudents(p);
                        return (
                          <div key={p.id} className="p-4 bg-slate-900 rounded-xl border border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div className="space-y-1">
                              <div className="flex items-center space-x-2">
                                <div className="w-6 h-6 rounded-md bg-gradient-to-br from-rose-400 to-pink-400 text-white font-bold flex items-center justify-center text-[10px]"><Heart className="h-3 w-3" /></div>
                                <span className="font-bold text-white text-sm">{p.name}</span>
                                <span className="text-[11px] text-slate-500">(@{p.username})</span>
                              </div>
                              <div className="flex items-center space-x-2 text-xs text-slate-400">
                                <span>Şifre: <code className="text-rose-300">{p.passwordHash}</code></span>
                                <span>|</span>
                                <span>Kayıt: {p.createdAt}</span>
                              </div>
                              <div className="flex items-center space-x-1 flex-wrap gap-1 mt-1">
                                <span className="text-[10px] text-slate-400">Öğrenciler:</span>
                                {linkedStudents.length > 0 ? linkedStudents.map(s => (
                                  <span key={s.id} className="text-[10px] bg-amber-500/20 text-amber-400 px-1.5 py-0.5 rounded border border-amber-500/30">{s.name}</span>
                                )) : <span className="text-[10px] text-slate-500">Yok</span>}
                              </div>
                            </div>
                            <button onClick={() => handleDeleteParent(p.id)} className="text-rose-400 hover:text-rose-300 p-1 rounded hover:bg-rose-500/10 cursor-pointer self-end"><Trash2 className="h-4 w-4" /></button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}

            {teacherTab === 'documents' && (
              <div className="space-y-6 bg-slate-950/80 p-6 rounded-2xl border border-slate-700/50 backdrop-blur">
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 pb-4 border-b border-slate-700">
                  <div className="lg:col-span-2 space-y-1">
                    <h3 className="text-xl font-bold text-white flex items-center space-x-2">
                      <FileText className="h-5 w-5 text-amber-400" />
                      <span>Doküman & PDF Direkt Firebase Yükleme</span>
                    </h3>
                  </div>
                  <div className="bg-slate-900 p-3 rounded-xl border border-slate-700 space-y-2">
                    <label className="block text-[11px] font-bold text-slate-300 uppercase">Yeni Kategori Ekle</label>
                    <form onSubmit={handleAddCategory} className="flex space-x-1">
                      <input type="text" value={newCatName} onChange={(e) => setNewCatName(e.target.value)} placeholder="Kategori" className="bg-slate-950 text-xs text-white px-2 py-1.5 rounded border border-slate-700 w-full focus:outline-none focus:border-amber-500" />
                      <button type="submit" className="bg-slate-800 hover:bg-slate-700 text-amber-400 text-xs px-2.5 rounded font-bold border border-amber-500/30 cursor-pointer">+</button>
                    </form>
                    <div className="flex flex-wrap gap-1 pt-1">
                      {categories.map(c => (
                        <span key={c} className="text-[10px] bg-slate-950 text-slate-300 px-2 py-0.5 rounded flex items-center space-x-1 border border-slate-700">
                          <span>{c}</span>
                          <button type="button" onClick={() => handleRemoveCategory(c)} className="text-rose-400 font-bold hover:text-rose-300 pl-1">×</button>
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                <form onSubmit={handleAddDocument} className="bg-slate-900 p-5 rounded-xl border border-slate-700 space-y-4">
                  <h4 className="text-sm font-bold text-amber-400">Doküman Detay Formu</h4>
                  <div>
  <label className="block text-xs font-bold text-slate-300 mb-2">
    Öğrenciye Özel
  </label>

  <div className="grid grid-cols-2 gap-2 bg-slate-950 p-3 rounded-lg border border-slate-700">
    {students.map(student => (
      <label
        key={student.id}
        className="flex items-center space-x-2 text-xs text-slate-300"
      >
        <input
          type="checkbox"
          checked={docTargetStudentIds.includes(student.id)}
          onChange={() => {
            setDocTargetStudentIds(prev =>
              prev.includes(student.id)
                ? prev.filter(id => id !== student.id)
                : [...prev, student.id]
            );
          }}
          className="accent-amber-500"
        />
        <span>{student.name}</span>
      </label>
    ))}
  </div>

  <p className="text-[10px] text-slate-500 mt-1">
    Hiçbir öğrenci seçilmezse doküman herkese görünür.
  </p>
</div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-300 mb-1">Başlık</label>
                      <input type="text" value={docTitle} onChange={(e) => setDocTitle(e.target.value)} placeholder="Doküman başlığı" className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500" />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-300 mb-1">Kategori</label>
                      <select value={docCategory} onChange={(e) => setDocCategory(e.target.value)} className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500">
                        <option value="">-- Seçiniz --</option>
                        {categories.map(c => (<option key={c} value={c}>{c}</option>))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-300 mb-1">Tip</label>
                      <select value={docType} onChange={(e) => setDocType(e.target.value as typeof docType)} className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500">
                        <option value="google-doc">📝 Google Doc</option>
                        <option value="video">🎥 Video</option>
                        <option value="pdf">📄 PDF Dosyası (Doğrudan Yükle)</option>
                        <option value="summary">📚 Özet</option>
                        <option value="link">🌐 Diğer</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-300 mb-1">
                        {docType === 'pdf' ? 'PDF Dosyası Seç' : 'URL / Link'}
                      </label>
                      {docType === 'pdf' ? (
                        <input type="file" accept=".pdf" onChange={handleFileChange} className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500" />
                      ) : (
                        <input type="text" value={docUrl} onChange={(e) => setDocUrl(e.target.value)} placeholder="https://..." className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500 text-amber-300" />
                      )}
                    </div>
                  </div>
                  <div className="flex items-center space-x-2 bg-slate-950 p-2 rounded-lg text-xs">
                    <span className="text-slate-400 font-semibold">⚡ Hızlı Şablonlar:</span>
                    <button type="button" onClick={() => { setDocType('google-doc'); insertSampleGoogleDoc('doc'); }} className="bg-slate-800 hover:bg-slate-700 text-amber-400 px-2 py-1 rounded border border-slate-700">Google Doc Linki</button>
                    <button type="button" onClick={() => { setDocType('video'); insertSampleGoogleDoc('video'); }} className="bg-slate-800 hover:bg-slate-700 text-purple-400 px-2 py-1 rounded border border-slate-700">Video Linki</button>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">Notlar</label>
                    <textarea value={docNotes} onChange={(e) => setDocNotes(e.target.value)} placeholder="Öğrenciye talimatlar..." rows={2} className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500" />
                  </div>
                  <div className="text-right">
                    <button type="submit" className="bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-slate-950 font-bold px-6 py-2 rounded-lg text-xs transition-colors cursor-pointer">Firebase'e Yayınla</button>
                  </div>
                </form>

                <div className="space-y-4">
                  <h4 className="text-sm font-bold text-slate-300">Yüklenen Dokümanlar</h4>
                  {nonVideoDocs.length === 0 ? (
                    <div className="p-8 text-center text-slate-500 bg-slate-900/40 rounded-xl border border-dashed border-slate-700 text-xs">Henüz doküman yok.</div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {nonVideoDocs.map(doc => (
                        <div key={doc.id} className="bg-slate-900 p-4 rounded-xl border border-slate-700 space-y-3 flex flex-col justify-between">
                          <div className="space-y-1">
                            <div className="flex items-center justify-between">
                              <span className="text-[10px] bg-gradient-to-r from-amber-500/20 to-orange-500/20 text-amber-400 font-bold px-2 py-0.5 rounded border border-amber-500/30">{doc.category}</span>
                              <span className="text-[10px] text-slate-500 font-mono">{doc.createdAt}</span>
                            </div>
                            <h5 className="text-sm font-bold text-white pt-1 flex items-center space-x-2">
                              {doc.type === 'pdf' && <FileUp className="h-4 w-4 text-red-400" />}
                              {doc.type === 'google-doc' && <FileText className="h-4 w-4 text-blue-400" />}
                              {doc.type === 'video' && <Video className="h-4 w-4 text-purple-400" />}
                              <span>{doc.title}</span>
                            </h5>
                            {doc.fileName && <p className="text-[10px] text-amber-300">📄 {doc.fileName}</p>}
                            <p className="text-xs text-slate-400 italic bg-slate-950/40 p-2 rounded border border-slate-700/60 mt-1 line-clamp-2">{doc.teacherNotes}</p>
                          </div>
                          <div className="pt-2 flex items-center justify-between border-t border-slate-700 text-xs">
                            <a href={doc.url} target={doc.type !== 'pdf' ? '_blank' : undefined} download={doc.type === 'pdf' ? doc.fileName || 'dokuman.pdf' : undefined} rel="noreferrer" className="text-amber-400 hover:underline flex items-center space-x-1 font-semibold">
                              <span>{doc.type === 'pdf' ? 'İndir / Aç' : 'Aç'}</span><ExternalLink className="h-3 w-3" />
                            </a>
                            <button onClick={() => handleDeleteDocument(doc.id)} className="text-rose-400 hover:text-rose-300 font-semibold flex items-center space-x-1">
                              <Trash2 className="h-3 w-3" /><span>Sil</span>
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {teacherTab === 'assignments' && (
              <div className="space-y-8 animate-fadeIn">
                <div className="bg-slate-950/80 p-6 rounded-2xl border border-slate-700/50 space-y-4 backdrop-blur">
                  <h3 className="text-lg font-bold text-white flex items-center space-x-2">
                    <ClipboardList className="h-5 w-5 text-amber-400" />
                    <span>Ödev Dağıtımı</span>
                  </h3>
                  <form onSubmit={handleCreateAssignment} className="bg-slate-900 p-4 rounded-xl border border-slate-700 space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div>
                        <label className="block text-xs font-bold text-slate-300 mb-1">Öğrenci</label>
                        <select data-ai-field="assign-student" value={assignStudentId} onChange={(e) => setAssignStudentId(e.target.value)} className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500">
                          <option value="all">📢 TÜM ÖĞRENCİLER</option>
                          {students.map(s => (<option key={s.id} value={s.id}>👤 {s.name}</option>))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-300 mb-1">Başlık</label>
                        <input data-ai-field="assign-title" type="text" value={assignTitle} onChange={(e) => setAssignTitle(e.target.value)} placeholder="Ödev başlığı" className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500" />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-300 mb-1">Son Tarih</label>
                        <input data-ai-field="assign-date" type="date" value={assignDueDate} onChange={(e) => setAssignDueDate(e.target.value)} className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500 text-amber-400" />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-300 mb-1">Talimatlar</label>
                      <textarea data-ai-field="assign-desc" value={assignDesc} onChange={(e) => setAssignDesc(e.target.value)} placeholder="Detaylar..." rows={2} className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500" />
                    </div>
                    <div className="text-right">
                      <button data-ai-submit="assign" type="submit" className="bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-slate-950 font-bold px-5 py-2 rounded-lg text-xs cursor-pointer">Firebase'e Dağıt</button>
                    </div>
                  </form>
                </div>

                <div className="bg-slate-950/80 p-6 rounded-2xl border border-slate-700/50 space-y-4 backdrop-blur">
                  <h3 className="text-lg font-bold text-white flex items-center space-x-2">
                    <Layers className="h-5 w-5 text-blue-400" />
                    <span>Sınav Linkleri</span>
                  </h3>
                  <form onSubmit={handleCreateExam} className="bg-slate-900 p-4 rounded-xl border border-slate-700 space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div>
                        <label className="block text-xs font-bold text-slate-300 mb-1">Sınav Adı</label>
                        <input data-ai-field="exam-title" type="text" value={examTitle} onChange={(e) => setExamTitle(e.target.value)} placeholder="Sınav başlığı" className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-blue-500" />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-300 mb-1">Kategori</label>
                        <input type="text" value={examCat} onChange={(e) => setExamCat(e.target.value)} placeholder="Deneme" className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-blue-500" />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-300 mb-1">Link</label>
                        <input data-ai-field="exam-url" type="text" value={examUrl} onChange={(e) => setExamUrl(e.target.value)} placeholder="https://..." className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-blue-500 text-blue-400" />
                      </div>
                    </div>
                    <div className="flex items-center justify-between">
                      <button type="button" onClick={() => insertSampleGoogleDoc('exam')} className="text-xs text-blue-400 hover:underline">⚡ Örnek Forms</button>
                      <button data-ai-submit="exam" type="submit" className="bg-gradient-to-r from-blue-500 to-cyan-500 hover:from-blue-600 hover:to-cyan-600 text-white font-bold px-5 py-2 rounded-lg text-xs cursor-pointer">Yayına Al</button>
                    </div>
                  </form>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <div className="bg-slate-950/80 p-4 rounded-xl border border-slate-700 space-y-3 backdrop-blur">
                    <h4 className="text-sm font-bold text-slate-200">Ödevler</h4>
                    {assignments.length === 0 ? (
                      <p className="text-xs text-slate-500 py-4 text-center">Ödev yok.</p>
                    ) : (
                      <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                        {assignments.map(a => {
                          const targetStudent = students.find(s => s.id === a.studentId);
                          return (
                            <div key={a.id} className="p-2.5 bg-slate-900 rounded-lg text-xs border border-slate-700 flex items-center justify-between">
                              <div>
                                <p className="font-bold text-white">{a.title}</p>
                                <p className="text-[10px] text-slate-400">Kime: {a.studentId === 'all' ? 'Tüm Sınıf' : targetStudent?.name}</p>
                                <p className="text-[10px] text-amber-400">Son: {a.dueDate}</p>
                              </div>
                              <div className="flex items-center space-x-2">
                                <span className={`px-2 py-0.5 rounded text-[9px] ${a.status === 'Tamamlandı' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-amber-500/20 text-amber-400'}`}>{a.status}</span>
                                <button onClick={() => handleDeleteAssignment(a.id)} className="text-rose-400 hover:text-rose-300"><Trash2 className="h-3.5 w-3.5" /></button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                  <div className="bg-slate-950/80 p-4 rounded-xl border border-slate-700 space-y-3 backdrop-blur">
                    <h4 className="text-sm font-bold text-slate-200">Sınavlar</h4>
                    {exams.length === 0 ? (
                      <p className="text-xs text-slate-500 py-4 text-center">Sınav yok.</p>
                    ) : (
                      <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                        {exams.map(e => (
                          <div key={e.id} className="p-2.5 bg-slate-900 rounded-lg text-xs border border-slate-700 flex items-center justify-between">
                            <div>
                              <p className="font-bold text-white">{e.title}</p>
                              <p className="text-[10px] text-slate-400">{e.category}</p>
                            </div>
                            <button onClick={() => handleDeleteExam(e.id)} className="text-rose-400 hover:text-rose-300"><Trash2 className="h-3.5 w-3.5" /></button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {teacherTab === 'summaries' && (
              <div className="space-y-6 bg-slate-950/80 p-6 rounded-2xl border border-slate-700/50 backdrop-blur">
                <h3 className="text-xl font-bold text-white flex items-center space-x-2">
                  <FileCheck className="h-5 w-5 text-emerald-400" />
                  <span>Gelen Ödevler</span>
                </h3>
                {assignments.filter(a => a.status === 'Tamamlandı').length === 0 ? (
                  <div className="p-12 text-center text-slate-500 bg-slate-900/50 rounded-xl border border-dashed border-slate-700">
                    <Clock className="h-8 w-8 text-slate-700 mx-auto" />
                    <p className="text-sm mt-2">Henüz teslim edilen ödev yok.</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {assignments.filter(a => a.status === 'Tamamlandı').map(item => {
                      const studentInfo = students.find(s => s.id === item.studentId);
                      return (
                        <div key={item.id} className="p-5 bg-slate-900 rounded-xl border border-slate-700 space-y-3">
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-700 pb-2">
                            <div>
                              <span className="text-[10px] bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 px-2 py-0.5 rounded font-bold uppercase mr-2">Teslim Edildi</span>
                              <strong className="text-xs text-white">{studentInfo?.name || 'Genel'}</strong>
                            </div>
                            <span className="text-[11px] text-slate-500 font-mono">{item.submittedAt}</span>
                          </div>
                          <h4 className="text-sm font-bold text-white">{item.title}</h4>
                          <p className="text-xs text-slate-300 bg-slate-950 p-3 rounded border border-slate-700">{item.studentNotes}</p>
                          {item.submissionFiles && item.submissionFiles.length > 0 && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-2">
                              {item.submissionFiles.map((url, index) =>
                                /\.pdf(\?|$)/i.test(url) || url.includes('/raw/upload/') ? (
                                  <a
                                    key={index}
                                    href={url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="flex items-center justify-between gap-2 bg-rose-500/15 text-rose-200 border border-rose-500/40 px-4 py-3 rounded-xl text-xs font-bold hover:bg-rose-500/25"
                                  >
                                    <span className="inline-flex items-center gap-2">
                                      <FileText className="h-4 w-4 text-rose-400" />
                                      Ödev PDF Dosyası {index + 1}
                                    </span>
                                    <ExternalLink className="h-3.5 w-3.5" />
                                  </a>
                                ) : (
                                  <a key={index} href={url} target="_blank" rel="noopener noreferrer">
                                    <img
                                      src={url}
                                      alt={`Ödev fotoğrafı ${index + 1}`}
                                      className="w-full max-w-md rounded-lg border border-slate-700 hover:border-emerald-400 transition-colors"
                                    />
                                  </a>
                                )
                              )}
                            </div>
                          )}
                          {item.submissionUrl && (!item.submissionFiles || item.submissionFiles.length === 0) && (
                            <a href={item.submissionUrl} target="_blank" rel="noreferrer" className="text-emerald-400 hover:underline text-xs inline-flex items-center space-x-1">
                              <span>{item.submissionUrl}</span><ExternalLink className="h-3 w-3" />
                            </a>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {teacherTab === 'calendar' && (
              <div className="space-y-6 bg-slate-950/80 p-6 rounded-2xl border border-slate-700/50 backdrop-blur">
                <div>
                  <h3 className="text-xl font-bold text-white flex items-center space-x-2">
                    <Calendar className="h-5 w-5 text-purple-400" />
                    <span>Takvim & Kayıtlar</span>
                  </h3>
                </div>
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  <div className="bg-slate-900 p-4 rounded-xl border border-slate-700 space-y-4">
                    <h4 className="text-xs font-bold text-purple-400 uppercase tracking-wider">Yeni Ders</h4>
                    <form onSubmit={handleCreateCalendarEvent} className="space-y-3">
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">Başlık</label>
                        <input data-ai-field="cal-title" type="text" value={calTitle} onChange={(e) => setCalTitle(e.target.value)} placeholder="Ders adı" className="w-full bg-slate-950 text-xs text-white p-2 rounded border border-slate-700 focus:border-purple-500 focus:outline-none" />
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[11px] text-slate-400 mb-1">Tarih</label>
                          <input data-ai-field="cal-date" type="date" value={calDate} onChange={(e) => setCalDate(e.target.value)} className="w-full bg-slate-950 text-xs text-amber-400 p-2 rounded border border-slate-700 focus:border-purple-500 focus:outline-none" />
                        </div>
                        <div>
                          <label className="block text-[11px] text-slate-400 mb-1">Saat</label>
                          <input type="time" value={calTime} onChange={(e) => setCalTime(e.target.value)} className="w-full bg-slate-950 text-xs text-white p-2 rounded border border-slate-700 focus:border-purple-500 focus:outline-none" />
                        </div>
                      </div>
                      <div>
                        <div>
  <label className="block text-[11px] text-slate-400 mb-1">
    Öğrenci
  </label>

  <select
    value={calStudentId}
    onChange={(e) => setCalStudentId(e.target.value)}
    className="w-full bg-slate-950 text-xs text-white p-2 rounded border border-slate-700 focus:border-purple-500 focus:outline-none"
  >
    <option value="all">Tüm Öğrenciler</option>

    {students.map((student) => (
      <option key={student.id} value={student.id}>
        {student.name}
      </option>
    ))}
  </select>
</div>
                        <label className="block text-[11px] text-slate-400 mb-1">Detay</label>
                        <textarea data-ai-field="cal-desc" value={calDesc} onChange={(e) => setCalDesc(e.target.value)} placeholder="Detaylar..." rows={2} className="w-full bg-slate-950 text-xs text-white p-2 rounded border border-slate-700 focus:border-purple-500 focus:outline-none" />
                      </div>
                      <button data-ai-submit="cal" type="submit" className="w-full bg-gradient-to-r from-purple-600 to-violet-600 hover:from-purple-700 hover:to-violet-700 text-white text-xs font-bold py-2 rounded-lg cursor-pointer">Firebase Takvime Ekle</button>
                    </form>
                  </div>
                  <div className="lg:col-span-2 space-y-3">
                    <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider">Dersler</h4>
                    {events.length === 0 ? (
                      <p className="text-xs text-slate-500 py-6 text-center">Ders yok.</p>
                    ) : (
                      <div className="space-y-3">
                        {events.map(evt => (
                          <div key={evt.id} className={`p-4 rounded-xl border transition-all ${evt.status.includes('Ders Yapıldı') ? 'bg-slate-900/40 border-slate-700 opacity-70' : 'bg-slate-900 border-purple-500/30'}`}>
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                              <div>
                                <span className={`text-[9px] px-2 py-0.5 rounded font-bold mr-2 ${evt.status.includes('Ders Yapıldı') ? 'bg-slate-950 text-slate-400' : 'bg-purple-500/20 text-purple-300'}`}>{evt.status}</span>
                                <span className="text-xs font-mono text-slate-400">{evt.date} @ {evt.time}</span>
                              </div>
                              <button onClick={() => handleDeleteEvent(evt.id)} className="text-slate-500 hover:text-rose-400 text-xs">Sil</button>
                            </div>
                            <h5 className="text-sm font-bold text-white mt-1">{evt.title}</h5>
                            <p className="text-xs text-slate-400 mt-1">{evt.description}</p>
                            {evt.recordingUrl && (
                              <div className="mt-2 p-2 bg-blue-500/10 rounded-lg border border-blue-500/20 text-xs flex items-center space-x-2">
                                <MonitorPlay className="h-4 w-4 text-blue-400" />
                                <a href={evt.recordingUrl} target="_blank" rel="noreferrer" className="text-blue-400 hover:underline flex items-center space-x-1">
                                  <span>Kayıt Linki</span><ExternalLink className="h-3 w-3" />
                                </a>
                              </div>
                            )}
                            {evt.status === 'Planlandı' && (
                              <div className="mt-3 pt-3 border-t border-slate-700 bg-slate-950 p-2.5 rounded-lg space-y-2">
                                <p className="text-[11px] text-amber-400 font-semibold">⚡ Tamamla & İşle:</p>
                                <div className="space-y-2">
                                  <input type="text" id={`notes-${evt.id}`} placeholder="Öğretmen notu..." className="bg-slate-900 text-xs text-white p-1.5 rounded border border-slate-700 w-full focus:outline-none" />
                                  <div className="flex items-center space-x-2">
                                    <input type="text" id={`rec-${evt.id}`} placeholder="Kayıt linki (opsiyonel)..." className="bg-slate-900 text-xs text-blue-300 p-1.5 rounded border border-slate-700 w-full focus:outline-none" />
                                    <button onClick={() => { const n = document.getElementById(`notes-${evt.id}`) as HTMLInputElement; const r = document.getElementById(`rec-${evt.id}`) as HTMLInputElement; handleMarkLessonCompleted(evt.id, n?.value, r?.value || undefined); }} className="bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-slate-950 font-black text-[11px] px-3 py-1.5 rounded-md whitespace-nowrap">✓ Yapıldı</button>
                                  </div>
                                </div>
                              </div>
                            )}
                            {evt.teacherSummary && (
                              <div className="mt-2 text-[11px] bg-slate-950 p-2 rounded text-emerald-300 border border-emerald-500/10">
                                <strong>Not:</strong> {evt.teacherSummary}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {teacherTab === 'aiLogs' && (() => {
              const videoDocsList = documents.filter(d => d.type === 'video');
              const activeChatStudents = new Set(aiLogs.map(l => l.studentId || l.studentName)).size;
              const q = aiLogSearch.trim().toLocaleLowerCase('tr-TR');
              const filteredChats = aiLogs.filter(log => {
                const matchStudent = aiLogFilter === 'all' || log.studentId === aiLogFilter;
                if (!matchStudent) return false;
                if (!q) return true;
                return (
                  String(log.studentName || '').toLocaleLowerCase('tr-TR').includes(q) ||
                  String(log.userText || '').toLocaleLowerCase('tr-TR').includes(q) ||
                  String(log.aiReply || '').toLocaleLowerCase('tr-TR').includes(q)
                );
              });

              return (
                <div className="space-y-6 bg-slate-950/85 p-5 sm:p-6 rounded-3xl border border-emerald-500/30 backdrop-blur shadow-2xl">
                  {/* Üst Başlık & KPI Kartları */}
                  <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-5 border-b border-slate-800">
                    <div className="space-y-1">
                      <div className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 px-2.5 py-0.5 rounded-full">
                        <Sparkles className="h-3 w-3" />
                        AI Yönetim Merkezi
                      </div>
                      <h3 className="text-xl sm:text-2xl font-black text-white tracking-tight">
                        Çalışma Arkadaşı Yönetim
                      </h3>
                      <p className="text-xs text-slate-400">
                        Öğrenci sohbetlerini canlı takip et, konu anlatım videolarını tek merkezden yönet.
                      </p>
                    </div>

                    <div className="grid grid-cols-3 gap-2.5 sm:gap-3 shrink-0">
                      <div className="bg-slate-900/90 border border-emerald-500/30 rounded-2xl px-4 py-3 text-center min-w-[96px]">
                        <p className="text-xl font-black text-emerald-400">{aiLogs.length}</p>
                        <p className="text-[10px] font-bold text-slate-400 mt-0.5">Toplam Sohbet</p>
                      </div>
                      <div className="bg-slate-900/90 border border-amber-500/30 rounded-2xl px-4 py-3 text-center min-w-[96px]">
                        <p className="text-xl font-black text-amber-400">{videoDocsList.length}</p>
                        <p className="text-[10px] font-bold text-slate-400 mt-0.5">Yüklü Video</p>
                      </div>
                      <div className="bg-slate-900/90 border border-sky-500/30 rounded-2xl px-4 py-3 text-center min-w-[96px]">
                        <p className="text-xl font-black text-sky-400">{activeChatStudents}</p>
                        <p className="text-[10px] font-bold text-slate-400 mt-0.5">Aktif Öğrenci</p>
                      </div>
                    </div>
                  </div>

                  {/* Alt Sekme Geçişi */}
                  <div className="inline-flex flex-wrap gap-1.5 bg-slate-900 p-1.5 rounded-2xl border border-slate-800">
                    <button
                      type="button"
                      data-ai-subtab="chats"
                      onClick={() => setAiMgmtTab('chats')}
                      className={`px-4 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-2 cursor-pointer ${
                        aiMgmtTab === 'chats'
                          ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 shadow-lg'
                          : 'text-slate-400 hover:text-white hover:bg-slate-800'
                      }`}
                    >
                      <Sparkles className="h-4 w-4" />
                      <span>Sohbet Geçmişi</span>
                      <span className={`px-1.5 py-0.5 rounded-full text-[10px] ${aiMgmtTab === 'chats' ? 'bg-slate-950/20 text-slate-950' : 'bg-slate-800 text-slate-300'}`}>
                        {aiLogs.length}
                      </span>
                    </button>
                    <button
                      type="button"
                      data-ai-subtab="videos"
                      onClick={() => setAiMgmtTab('videos')}
                      className={`px-4 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-2 cursor-pointer ${
                        aiMgmtTab === 'videos'
                          ? 'bg-gradient-to-r from-amber-500 to-rose-500 text-white shadow-lg'
                          : 'text-slate-400 hover:text-white hover:bg-slate-800'
                      }`}
                    >
                      <FileText className="h-4 w-4" />
                      <span>Dosya Ekle & Videolar</span>
                      <span className={`px-1.5 py-0.5 rounded-full text-[10px] ${aiMgmtTab === 'videos' ? 'bg-white/20 text-white' : 'bg-slate-800 text-slate-300'}`}>
                        {videoDocsList.length}
                      </span>
                    </button>
                  </div>

                  {/* ALT SEKME 1: SOHBET GEÇMİŞİ */}
                  {aiMgmtTab === 'chats' && (
                    <div className="space-y-4">
                      {/* Filtre ve Arama Çubuğu */}
                      <div className="flex flex-col sm:flex-row gap-2.5 bg-slate-900/70 p-3 rounded-2xl border border-slate-800">
                        <input
                          type="text"
                          value={aiLogSearch}
                          onChange={(e) => setAiLogSearch(e.target.value)}
                          placeholder="Soru, cevap veya öğrenci adında ara..."
                          className="flex-1 bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
                        />
                        <select
                          value={aiLogFilter}
                          onChange={(e) => setAiLogFilter(e.target.value)}
                          className="bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2 text-xs text-white font-semibold focus:outline-none focus:border-emerald-500 min-w-[200px]"
                        >
                          <option value="all">Tüm Öğrenciler ({aiLogs.length})</option>
                          {students.map(s => (
                            <option key={s.id} value={s.id}>
                              {s.name} ({aiLogs.filter(l => l.studentId === s.id).length})
                            </option>
                          ))}
                        </select>
                      </div>

                      {filteredChats.length === 0 ? (
                        <div className="p-12 text-center bg-slate-900/50 rounded-2xl border border-dashed border-slate-700 space-y-2">
                          <Sparkles className="h-8 w-8 text-slate-600 mx-auto" />
                          <p className="text-sm font-bold text-slate-300">Sohbet kaydı bulunamadı</p>
                          <p className="text-xs text-slate-500">Arama veya öğrenci filtresini değiştirip tekrar deneyebilirsin.</p>
                        </div>
                      ) : (
                        <div className="space-y-3">
                          {filteredChats.map(log => (
                            <div
                              key={log.id}
                              className="bg-gradient-to-br from-slate-900 to-slate-900/70 border border-slate-700/80 hover:border-emerald-500/40 transition-all rounded-2xl p-4 sm:p-5 space-y-3.5 shadow-lg"
                            >
                              {/* Kart Üst Bar */}
                              <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-800">
                                <div className="flex items-center gap-2.5">
                                  <div className="w-8 h-8 rounded-full bg-gradient-to-br from-amber-500 to-orange-500 text-slate-950 font-black text-xs flex items-center justify-center shrink-0">
                                    {String(log.studentName || 'Ö').charAt(0).toUpperCase()}
                                  </div>
                                  <div>
                                    <p className="text-xs font-black text-white">{log.studentName || 'Öğrenci'}</p>
                                    <p className="text-[10px] text-slate-400 font-mono">{log.createdAt || ''}</p>
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => deleteDocFromFirebase('aiLogs', log.id)}
                                  className="text-[11px] font-bold text-rose-400 hover:text-rose-200 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 px-2.5 py-1 rounded-lg transition-all cursor-pointer"
                                >
                                  Sil
                                </button>
                              </div>

                              {/* Konuşma Balonları */}
                              <div className="space-y-2.5">
                                <div className="bg-amber-500/10 border border-amber-500/30 rounded-2xl rounded-tl-sm px-4 py-3 space-y-1">
                                  <span className="text-[10px] font-black uppercase tracking-wider text-amber-300">Öğrenci Sordu</span>
                                  <p className="text-xs sm:text-sm text-white leading-relaxed">{log.userText}</p>
                                </div>
                                <div className="bg-emerald-500/10 border border-emerald-500/25 rounded-2xl rounded-tr-sm px-4 py-3 space-y-1">
                                  <span className="text-[10px] font-black uppercase tracking-wider text-emerald-300">Çalışma Arkadaşı Cevabı</span>
                                  <div className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                                    {renderRichText(log.aiReply || '')}
                                  </div>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* ALT SEKME 2: DOSYA EKLE & VİDEOLAR (TÜM VİDEOLAR KORUNDU) */}
                  {aiMgmtTab === 'videos' && (
                    <div className="space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-bold text-white flex items-center space-x-2">
                      <FileText className="h-5 w-5 text-amber-400" />
                      <span>Konu Anlatım Videosu Ekle</span>
                    </h3>
                    <p className="text-xs text-slate-400 mt-1">
                      100 MB altındaki videoları doğrudan yükleyebilir, 100 MB üstü büyük videoları YouTube (Liste Dışı) veya Google Drive bağlantısı olarak ekleyebilirsin. Öğrenci ilgili konuyu sorduğunda AI altında <strong>Konu Anlatımını Aç</strong> kartını gösterir.
                    </p>
                  </div>
                  <div className="inline-flex flex-wrap bg-slate-900 p-1 rounded-xl border border-slate-700 shrink-0 gap-1">
                    <button
                      type="button"
                      onClick={() => { setVideoMode('bulkYoutube'); setVideoStatus(''); }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${videoMode === 'bulkYoutube' ? 'bg-rose-500 text-white' : 'text-slate-400 hover:text-white'}`}
                    >
                      Toplu YouTube Ekle
                    </button>
                    <button
                      type="button"
                      onClick={() => { setVideoMode('link'); setVideoStatus(''); }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${videoMode === 'link' ? 'bg-emerald-500 text-slate-950' : 'text-slate-400 hover:text-white'}`}
                    >
                      Tekli Link Ekle
                    </button>
                    <button
                      type="button"
                      onClick={() => { setVideoMode('upload'); setVideoStatus(''); }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${videoMode === 'upload' ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-white'}`}
                    >
                      Dosyadan Yükle (≤100 MB)
                    </button>
                  </div>
                </div>

                {videoMode === 'bulkYoutube' ? (
                  <div className="bg-slate-900 p-5 rounded-xl border border-rose-500/30 space-y-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-200 mb-1">
                        YouTube Linklerini Toplu Yapıştır (her satıra bir link — tek seferde en fazla 60 video)
                      </label>
                      <textarea
                        rows={6}
                        value={bulkYoutubeText}
                        onChange={(e) => setBulkYoutubeText(e.target.value)}
                        placeholder={"https://youtu.be/...\nhttps://www.youtube.com/watch?v=...\nhttps://youtu.be/..."}
                        className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2.5 text-xs text-white focus:outline-none focus:border-rose-500 font-mono"
                      />
                      <p className="text-[11px] text-slate-400 mt-1.5">
                        Videoların <strong>Liste Dışı</strong> veya <strong>Herkese Açık</strong> olmalı. Sistem her videonun YouTube başlığını otomatik çekip Türkçe anahtar kelimelerini üretir.
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-2">
                      <button
                        type="button"
                        disabled={bulkFetching || bulkSaving}
                        onClick={handleFetchBulkYoutube}
                        className="bg-gradient-to-r from-rose-500 to-amber-500 hover:brightness-110 disabled:opacity-50 text-white font-bold px-5 py-2.5 rounded-xl text-xs cursor-pointer"
                      >
                        {bulkFetching ? 'Başlıklar Çekiliyor...' : 'Başlıkları ve Anahtar Kelimeleri Çek'}
                      </button>
                    </div>

                    {bulkStatus && (
                      <div className={`text-xs p-3 rounded-lg border ${bulkStatus.startsWith('✅') ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-300' : bulkStatus.startsWith('Hata:') ? 'bg-rose-500/10 border-rose-500/40 text-rose-300' : 'bg-amber-500/10 border-amber-500/40 text-amber-300'}`}>
                        {bulkStatus}
                      </div>
                    )}

                    {bulkYoutubeItems.length > 0 && (
                      <div className="space-y-3 pt-2 border-t border-slate-800">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-bold text-slate-300">
                            Önizleme ({bulkYoutubeItems.filter(x => x.selected).length}/{bulkYoutubeItems.length} seçili)
                          </span>
                          <button
                            type="button"
                            disabled={bulkSaving || bulkYoutubeItems.filter(x => x.selected).length === 0}
                            onClick={handleSaveBulkYoutube}
                            className="bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-black px-5 py-2 rounded-xl text-xs cursor-pointer"
                          >
                            {bulkSaving ? 'Kaydediliyor...' : `Seçilenleri Sisteme Kaydet (${bulkYoutubeItems.filter(x => x.selected).length})`}
                          </button>
                        </div>

                        <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
                          {bulkYoutubeItems.map((item, idx) => (
                            <div
                              key={`${item.url}-${idx}`}
                              className={`p-3 rounded-xl border ${item.error ? 'bg-rose-950/30 border-rose-500/30' : item.alreadyExists ? 'bg-slate-950/60 border-slate-700/60 opacity-75' : 'bg-slate-950 border-slate-700'} space-y-2`}
                            >
                              <div className="flex items-start gap-2.5">
                                <input
                                  type="checkbox"
                                  checked={item.selected}
                                  disabled={!!item.error || bulkSaving}
                                  onChange={(e) => {
                                    const checked = e.target.checked;
                                    setBulkYoutubeItems(prev => prev.map((r, i) => i === idx ? { ...r, selected: checked } : r));
                                  }}
                                  className="mt-1 accent-emerald-500 cursor-pointer"
                                />
                                <div className="flex-1 min-w-0 space-y-2">
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <a href={item.url} target="_blank" rel="noreferrer" className="text-[11px] text-sky-400 hover:underline truncate max-w-[320px]">
                                      {item.url}
                                    </a>
                                    {item.alreadyExists && (
                                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-500/20 text-amber-300">Zaten yüklü</span>
                                    )}
                                    {item.error && (
                                      <span className="text-[10px] font-bold text-rose-400">{item.error}</span>
                                    )}
                                  </div>
                                  {!item.error && (
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                                      <input
                                        type="text"
                                        value={item.title}
                                        disabled={bulkSaving}
                                        onChange={(e) => {
                                          const val = e.target.value;
                                          setBulkYoutubeItems(prev => prev.map((r, i) => i === idx ? { ...r, title: val } : r));
                                        }}
                                        placeholder="Video başlığı"
                                        className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-emerald-500"
                                      />
                                      <input
                                        type="text"
                                        value={item.keywords}
                                        disabled={bulkSaving}
                                        onChange={(e) => {
                                          const val = e.target.value;
                                          setBulkYoutubeItems(prev => prev.map((r, i) => i === idx ? { ...r, keywords: val } : r));
                                        }}
                                        placeholder="Anahtar kelimeler"
                                        className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-emerald-500"
                                      />
                                    </div>
                                  )}
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                <form onSubmit={handleUploadVideoDoc} className="bg-slate-900 p-5 rounded-xl border border-slate-700 space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-300 mb-1">Video / Konu Adı</label>
                      <input
                        type="text"
                        value={videoTitle}
                        onChange={(e) => setVideoTitle(e.target.value)}
                        placeholder="Örn: İsimler Konu Anlatımı"
                        className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-300 mb-1">Anahtar Kelimeler / Not</label>
                      <input
                        type="text"
                        value={videoTags}
                        onChange={(e) => setVideoTags(e.target.value)}
                        placeholder="Örn: isimler, adlar, özel isim, tür isim"
                        className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500"
                      />
                    </div>
                  </div>

                  {videoMode === 'upload' ? (
                    <div>
                      <label className="block text-xs font-bold text-slate-300 mb-1">Video Dosyası (MP4, MOV, WebM — Cloudinary ücretsiz sınır: 100 MB)</label>
                      <input
                        type="file"
                        accept="video/*"
                        onChange={(e) => {
                          const picked = e.target.files?.[0] || null;
                          setVideoFile(picked);
                          setVideoProgress(0);
                          setVideoStatus('');
                        }}
                        className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-300 file:mr-3 file:py-1 file:px-3 file:rounded-md file:border-0 file:text-xs file:font-bold file:bg-amber-500 file:text-slate-950 hover:file:bg-amber-400 cursor-pointer"
                      />
                      {videoFile && (
                        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                          <p className={`text-[11px] font-medium ${videoFile.size > MAX_CLOUDINARY_FREE_VIDEO_BYTES ? 'text-rose-400' : 'text-amber-300'}`}>
                            Seçilen dosya: {videoFile.name} ({(videoFile.size / (1024 * 1024)).toFixed(1)} MB)
                            {videoFile.size > MAX_CLOUDINARY_FREE_VIDEO_BYTES && ' — 100 MB sınırını aşıyor!'}
                          </p>
                          {videoFile.size > MAX_CLOUDINARY_FREE_VIDEO_BYTES && (
                            <button
                              type="button"
                              onClick={() => { setVideoMode('link'); setVideoStatus(''); }}
                              className="text-[11px] font-bold text-emerald-400 hover:underline cursor-pointer"
                            >
                              Link Ekle sekmesine geç →
                            </button>
                          )}
                        </div>
                      )}
                      {videoUploading && videoProgress > 0 && (
                        <div className="mt-2 w-full bg-slate-950 rounded-full h-2 overflow-hidden border border-slate-700">
                          <div
                            className="bg-gradient-to-r from-amber-500 to-emerald-400 h-2 transition-all duration-300"
                            style={{ width: `${videoProgress}%` }}
                          />
                        </div>
                      )}
                    </div>
                  ) : (
                    <div>
                      <label className="block text-xs font-bold text-slate-300 mb-1">Video Bağlantısı (YouTube Liste Dışı / Google Drive / Direkt MP4)</label>
                      <input
                        type="url"
                        value={videoLink}
                        onChange={(e) => setVideoLink(e.target.value)}
                        placeholder="https://drive.google.com/file/d/... veya https://youtu.be/..."
                        className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                      />
                      <p className="text-[11px] text-slate-400 mt-1.5">
                        İpucu: 100 MB üstü videoları <strong>YouTube (Liste Dışı)</strong> veya <strong>Google Drive</strong>'a (<em>Bağlantıya sahip olan herkes görüntüleyebilir</em>) yükleyip linkini buraya yapıştırabilirsin.
                      </p>
                    </div>
                  )}

                  {videoStatus && (
                    <div className={`text-xs p-3 rounded-lg border ${videoStatus.startsWith('✅') ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-300' : videoStatus.startsWith('Hata:') ? 'bg-rose-500/10 border-rose-500/40 text-rose-300' : 'bg-amber-500/10 border-amber-500/40 text-amber-300'}`}>
                      {videoStatus}
                    </div>
                  )}

                  <div className="text-right">
                    <button
                      type="submit"
                      disabled={videoUploading || (videoMode === 'upload' && !!videoFile && videoFile.size > MAX_CLOUDINARY_FREE_VIDEO_BYTES)}
                      className="bg-gradient-to-r from-amber-500 to-rose-500 hover:brightness-110 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold px-6 py-2.5 rounded-xl text-xs cursor-pointer"
                    >
                      {videoUploading ? 'Kaydediliyor...' : videoMode === 'link' ? 'Video Linkini Kaydet' : 'Videoyu Yükle ve Kaydet'}
                    </button>
                  </div>
                </form>
                )}

                <div className="space-y-3">
                  <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider">Yüklü Videolar ({documents.filter(d => d.type === 'video').length})</h4>
                  {documents.filter(d => d.type === 'video').length === 0 ? (
                    <div className="p-6 text-center text-slate-500 bg-slate-900/50 rounded-xl border border-dashed border-slate-700 text-xs">
                      Henüz yüklenmiş konu anlatım videosu yok.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {documents.filter(d => d.type === 'video').map(vid => (
                        <div key={vid.id} className="bg-slate-900 p-4 rounded-xl border border-slate-700 flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-white truncate">{vid.title}</p>
                            <p className="text-[11px] text-slate-400 truncate">{vid.teacherNotes}</p>
                          </div>
                          <div className="flex items-center space-x-2 shrink-0">
                            <a href={vid.url} target="_blank" rel="noopener noreferrer" className="text-xs bg-amber-500/20 text-amber-300 border border-amber-500/40 px-2.5 py-1 rounded-lg font-bold hover:bg-amber-500/30">Aç</a>
                            <button onClick={() => deleteDocFromFirebase('documents', vid.id)} className="text-xs text-rose-400 hover:text-rose-300 px-2 py-1 rounded-lg hover:bg-rose-500/10 cursor-pointer">Sil</button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                    </div>
                  )}
                </div>
              );
            })()}
          </div>
        )}

        {/* STUDENT DASHBOARD - COLORFUL, NO RECORDINGS */}
        {currentRole === 'student' && currentStudentUser && (
          <div className="space-y-8 animate-fadeIn">
            {(() => {
              const myAllAssigns = assignments.filter(a => a.studentId === currentStudentUser.id || a.studentId === 'all');
              const myDoneCount = myAllAssigns.filter(a => a.status === 'Tamamlandı').length;
              const myPendingCount = myAllAssigns.filter(a => a.status === 'Bekliyor').length;
              const pct = myAllAssigns.length > 0 ? Math.round((myDoneCount / myAllAssigns.length) * 100) : 0;
              const radius = 26;
              const circ = 2 * Math.PI * radius;
              const offset = circ - (pct / 100) * circ;
              const nextEvt = [...events]
                .filter(e => e.status === 'Planlandı' && e.date)
                .sort((a, b) => String(a.date).localeCompare(String(b.date)))[0];
              const daysUntilEvt = nextEvt
                ? Math.ceil((new Date(`${nextEvt.date}T00:00:00`).getTime() - new Date(new Date().toISOString().slice(0, 10) + 'T00:00:00').getTime()) / 86400000)
                : null;
              return (
                <div className="bg-slate-950/65 backdrop-blur-xl p-6 sm:p-7 rounded-3xl shadow-2xl border border-white/10 text-white relative overflow-hidden">
                  <div className="pointer-events-none absolute -top-20 -right-16 w-64 h-64 bg-emerald-500/15 rounded-full blur-3xl" />
                  <div className="pointer-events-none absolute -bottom-24 -left-16 w-56 h-56 bg-purple-500/15 rounded-full blur-3xl" />
                  <div className="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
                    <div className="space-y-2">
                      <span className="inline-flex items-center gap-1.5 bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[10px] font-bold px-3 py-1 rounded-full uppercase tracking-wider">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                        Öğrenci Paneli
                      </span>
                      <h2 className="text-2xl sm:text-3xl font-black tracking-tight">Hoş Geldin, {currentStudentUser.name}</h2>
                      <p className="text-slate-300/85 text-xs sm:text-sm max-w-2xl">Ödevlerin, duyuruların, sınavların ve Çalışma Arkadaşın burada hazır.</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                      <div className="flex items-center gap-3 bg-slate-900/75 border border-white/10 rounded-2xl px-4 py-2.5 backdrop-blur-md">
                        <div className="relative w-14 h-14 flex items-center justify-center shrink-0">
                          <svg className="w-14 h-14 -rotate-90" viewBox="0 0 64 64">
                            <circle cx="32" cy="32" r={radius} stroke="rgba(255,255,255,0.12)" strokeWidth="6" fill="none" />
                            <circle cx="32" cy="32" r={radius} stroke="#34d399" strokeWidth="6" fill="none" strokeLinecap="round" strokeDasharray={circ} strokeDashoffset={offset} />
                          </svg>
                          <span className="absolute text-xs font-black text-white">%{pct}</span>
                        </div>
                        <div>
                          <p className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">Ödev Hedefi</p>
                          <p className="text-xs font-bold text-emerald-300">{myDoneCount} / {myAllAssigns.length} tamam</p>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <div className="bg-slate-900/75 border border-amber-500/25 rounded-2xl px-3.5 py-2.5 min-w-[92px]">
                          <p className="text-[10px] text-amber-300/80 font-bold uppercase">Bekleyen</p>
                          <p className="text-lg font-black text-white leading-tight">{myPendingCount}</p>
                        </div>
                        <div className="bg-slate-900/75 border border-cyan-500/25 rounded-2xl px-3.5 py-2.5 min-w-[92px]">
                          <p className="text-[10px] text-cyan-300/80 font-bold uppercase">Duyuru</p>
                          <p className="text-lg font-black text-white leading-tight">{announcements.length}</p>
                        </div>
                        <div className="bg-slate-900/75 border border-purple-500/25 rounded-2xl px-3.5 py-2.5 min-w-[104px]">
                          <p className="text-[10px] text-purple-300/80 font-bold uppercase">Sıradaki Ders</p>
                          <p className="text-xs font-black text-white leading-tight mt-1">
                            {daysUntilEvt === null ? 'Planlı yok' : daysUntilEvt <= 0 ? 'Bugün!' : daysUntilEvt === 1 ? 'Yarın' : `${daysUntilEvt} gün kaldı`}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })()}

            <div className="bg-slate-950/60 p-1.5 rounded-2xl border border-white/10 flex flex-wrap gap-1 backdrop-blur-xl shadow-xl">
              <button data-ai-stab="dashboard" onClick={() => handleStudentTabChange('dashboard')} className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${studentTab === 'dashboard' ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow-lg' : 'text-slate-400 hover:text-white hover:bg-slate-800'}`}>🏠 Ana Sayfa</button>
              <button data-ai-stab="documents" onClick={() => handleStudentTabChange('documents')} className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${studentTab === 'documents' ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow-lg' : 'text-slate-400 hover:text-white hover:bg-slate-800'}`}>📚 Dokümanlar ({nonVideoDocs.length})</button>
              <button data-ai-stab="assignments" onClick={() => handleStudentTabChange('assignments')} className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${studentTab === 'assignments' ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow-lg' : 'text-slate-400 hover:text-white hover:bg-slate-800'}`}>📝 Ödevlerim ({assignments.filter(a => (a.studentId === currentStudentUser.id || a.studentId === 'all') && a.status === 'Bekliyor').length})</button>
              <button data-ai-stab="exams" onClick={() => handleStudentTabChange('exams')} className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${studentTab === 'exams' ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow-lg' : 'text-slate-400 hover:text-white hover:bg-slate-800'}`}>🎯 Sınavlar ({exams.length})</button>
              <button data-ai-stab="calendar" onClick={() => handleStudentTabChange('calendar')} className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${studentTab === 'calendar' ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow-lg' : 'text-slate-400 hover:text-white hover:bg-slate-800'}`}>📅 Takvim</button>
            </div>

            {studentTab === 'dashboard' && (
              <div className="space-y-6">
                {(() => {
                  const pendingCount = assignments.filter(a => (a.studentId === currentStudentUser.id || a.studentId === 'all') && a.status === 'Bekliyor').length;
                  const plannedCount = events.filter(e => e.status === 'Planlandı').length;
                  const shortcuts: Array<{
                    key: 'assignments' | 'documents' | 'exams' | 'calendar';
                    title: string;
                    meta: string;
                    emoji: string;
                    border: string;
                    accent: string;
                  }> = [
                    {
                      key: 'assignments',
                      title: 'Ödevlerim',
                      meta: pendingCount > 0 ? `${pendingCount} bekleyen ödev` : 'Hepsi tamamlandı',
                      emoji: '📝',
                      border: 'border-amber-500/30 hover:border-amber-400/60',
                      accent: 'text-amber-300',
                    },
                    {
                      key: 'documents',
                      title: 'Dokümanlar',
                      meta: `${nonVideoDocs.length} doküman hazır`,
                      emoji: '📚',
                      border: 'border-cyan-500/30 hover:border-cyan-400/60',
                      accent: 'text-cyan-300',
                    },
                    {
                      key: 'exams',
                      title: 'Sınavlar',
                      meta: `${exams.length} deneme sınavı`,
                      emoji: '🎯',
                      border: 'border-rose-500/30 hover:border-rose-400/60',
                      accent: 'text-rose-300',
                    },
                    {
                      key: 'calendar',
                      title: 'Takvim',
                      meta: plannedCount > 0 ? `${plannedCount} planlı ders` : 'Planlı ders yok',
                      emoji: '📅',
                      border: 'border-purple-500/30 hover:border-purple-400/60',
                      accent: 'text-purple-300',
                    },
                  ];
                  const sorted = [...shortcuts].sort(
                    (a, b) => (studentUsage[b.key] || 0) - (studentUsage[a.key] || 0)
                  );
                  const maxHits = studentUsage[sorted[0]?.key] || 0;
                  return (
                    <div className="bg-slate-950/65 p-4 sm:p-5 rounded-2xl border border-white/10 backdrop-blur-xl space-y-3 shadow-xl">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-xs font-black text-white uppercase tracking-wider flex items-center gap-2">
                          <Sparkles className="h-4 w-4 text-emerald-400" />
                          <span>Hızlı Kısayollar</span>
                        </h3>
                        <span className="text-[10px] text-slate-400">
                          {maxHits > 0 ? 'En sık girdiklerin üstte' : 'Kullandıkça sana göre sıralanır'}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                        {sorted.map((item, idx) => {
                          const hits = studentUsage[item.key] || 0;
                          const isTop = idx === 0 && maxHits > 0;
                          return (
                            <button
                              key={item.key}
                              type="button"
                              onClick={() => handleStudentTabChange(item.key)}
                              className={`relative text-left p-3.5 rounded-2xl bg-slate-900/80 hover:bg-slate-800/90 border ${item.border} transition-all cursor-pointer group`}
                            >
                              {isTop && (
                                <span className="absolute top-2.5 right-2.5 text-[9px] font-black uppercase px-1.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/35">
                                  En sık
                                </span>
                              )}
                              <div className="flex items-center gap-2.5">
                                <span className="text-xl">{item.emoji}</span>
                                <div className="min-w-0">
                                  <p className={`text-xs font-black ${item.accent} group-hover:text-white transition-colors truncate`}>
                                    {item.title}
                                  </p>
                                  <p className="text-[10px] text-slate-400 truncate mt-0.5">{item.meta}</p>
                                </div>
                              </div>
                              {hits > 0 && (
                                <p className="text-[9px] text-slate-500 mt-2">{hits} kez açtın</p>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}

                {(() => {
                  const todayMs = new Date(new Date().toISOString().slice(0, 10) + 'T00:00:00').getTime();
                  const getDaysLabel = (dateStr?: string) => {
                    if (!dateStr) return null;
                    const diff = Math.ceil((new Date(`${dateStr}T00:00:00`).getTime() - todayMs) / 86400000);
                    if (isNaN(diff)) return null;
                    if (diff < 0) return { text: 'Süresi geçti', cls: 'bg-rose-500/20 text-rose-300 border-rose-500/30' };
                    if (diff === 0) return { text: 'Bugün', cls: 'bg-amber-500/25 text-amber-200 border-amber-400/40' };
                    if (diff === 1) return { text: 'Yarın', cls: 'bg-amber-500/20 text-amber-300 border-amber-500/30' };
                    return { text: `${diff} gün kaldı`, cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' };
                  };
                  const pendingList = assignments.filter(a => (a.studentId === currentStudentUser.id || a.studentId === 'all') && a.status === 'Bekliyor');
                  const plannedList = [...events]
                    .filter(e => e.status === 'Planlandı')
                    .sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')));
                  const recentVideos = documents.filter(d => d.type === 'video').slice(-3).reverse();
                  const getYtThumb = (url?: string) => {
                    if (!url) return null;
                    const m = url.match(/(?:v=|youtu\.be\/|embed\/|shorts\/)([A-Za-z0-9_-]{11})/);
                    return m ? `https://img.youtube.com/vi/${m[1]}/mqdefault.jpg` : null;
                  };

                  return (
                    <>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        <div className="bg-gradient-to-br from-amber-500/10 to-orange-500/10 p-4 rounded-2xl border border-amber-500/30 space-y-3 backdrop-blur-xl">
                          <div className="flex items-center justify-between">
                            <h4 className="text-xs font-bold text-amber-300 uppercase flex items-center space-x-2">
                              <Target className="h-4 w-4" />
                              <span>Bekleyen Ödevler</span>
                            </h4>
                            <button
                              type="button"
                              onClick={() => handleStudentTabChange('assignments')}
                              className="text-[11px] font-bold text-amber-300 hover:text-amber-200 cursor-pointer"
                            >
                              Ödeve Git →
                            </button>
                          </div>
                          {pendingList.length === 0 ? (
                            <p className="text-xs text-slate-400 py-6 text-center">Bekleyen ödev yok! 🎉</p>
                          ) : (
                            <div className="space-y-2">
                              {pendingList.slice(0, 3).map(a => {
                                const badge = getDaysLabel(a.dueDate);
                                return (
                                  <button
                                    key={a.id}
                                    type="button"
                                    onClick={() => handleStudentTabChange('assignments')}
                                    className="w-full text-left p-3 bg-slate-900/90 hover:bg-slate-800/90 rounded-xl border border-white/10 text-xs transition-colors cursor-pointer space-y-1.5"
                                  >
                                    <p className="font-bold text-white leading-snug">{a.title}</p>
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="text-[10px] text-amber-400 font-mono">Son: {a.dueDate}</span>
                                      {badge && (
                                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${badge.cls}`}>
                                          {badge.text}
                                        </span>
                                      )}
                                    </div>
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>

                        <div className="bg-gradient-to-br from-cyan-500/10 to-teal-500/10 p-4 rounded-2xl border border-cyan-500/30 space-y-3 backdrop-blur-xl">
                          <div className="flex items-center justify-between">
                            <h4 className="text-xs font-bold text-cyan-300 uppercase flex items-center space-x-2">
                              <Sparkles className="h-4 w-4" />
                              <span>Duyurular</span>
                            </h4>
                            <span className="text-[10px] font-bold text-cyan-300/80">{announcements.length} adet</span>
                          </div>
                          {announcements.length === 0 ? (
                            <p className="text-xs text-slate-400 py-6 text-center">Şu an yeni duyuru yok.</p>
                          ) : (
                            <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                              {announcements.slice(0, 5).map(ann => (
                                <div key={ann.id} className="p-3 bg-slate-900/90 rounded-xl border border-cyan-500/20 text-xs space-y-1">
                                  <div className="flex items-center justify-between gap-2">
                                    <p className="font-bold text-white leading-snug">{ann.title}</p>
                                    <span className="text-[10px] text-slate-400 shrink-0">{ann.createdAt}</span>
                                  </div>
                                  {ann.message && <p className="text-[11px] text-slate-300 leading-relaxed">{ann.message}</p>}
                                </div>
                              ))}
                            </div>
                          )}
                        </div>

                        <div className="bg-gradient-to-br from-purple-500/10 to-violet-500/10 p-4 rounded-2xl border border-purple-500/30 space-y-3 backdrop-blur-xl">
                          <div className="flex items-center justify-between">
                            <h4 className="text-xs font-bold text-purple-300 uppercase flex items-center space-x-2">
                              <Calendar className="h-4 w-4" />
                              <span>Gelecek Dersler</span>
                            </h4>
                            <button
                              type="button"
                              onClick={() => handleStudentTabChange('calendar')}
                              className="text-[11px] font-bold text-purple-300 hover:text-purple-200 cursor-pointer"
                            >
                              Takvime Git →
                            </button>
                          </div>
                          {plannedList.length === 0 ? (
                            <p className="text-xs text-slate-400 py-6 text-center">Planlı ders yok.</p>
                          ) : (
                            <div className="space-y-2">
                              {plannedList.slice(0, 3).map(e => {
                                const badge = getDaysLabel(e.date);
                                return (
                                  <div key={e.id} className="p-3 bg-slate-900/90 rounded-xl border border-white/10 text-xs space-y-1.5">
                                    <p className="font-bold text-purple-200 leading-snug">{e.title}</p>
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="text-[10px] text-slate-400 font-mono">{e.date} • {e.time}</span>
                                      {badge && (
                                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${badge.cls}`}>
                                          {badge.text}
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      </div>

                      {recentVideos.length > 0 && (
                        <div className="bg-slate-950/65 p-5 rounded-2xl border border-white/10 backdrop-blur-xl space-y-3">
                          <h4 className="text-xs font-bold text-emerald-300 uppercase tracking-wide flex items-center gap-2">
                            <BookOpen className="h-4 w-4" />
                            <span>Son Konu Anlatım Videoları</span>
                          </h4>
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                            {recentVideos.map(vid => {
                              const thumb = getYtThumb(vid.url);
                              return (
                                <a
                                  key={vid.id}
                                  href={vid.url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="group bg-slate-900/85 hover:bg-slate-800/90 border border-white/10 hover:border-emerald-400/40 rounded-2xl overflow-hidden transition-all"
                                >
                                  {thumb && (
                                    <div className="aspect-video w-full overflow-hidden bg-slate-950">
                                      <img src={thumb} alt={vid.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                                    </div>
                                  )}
                                  <div className="p-3">
                                    <p className="text-xs font-bold text-white line-clamp-2 leading-snug">{vid.title}</p>
                                    <span className="inline-block text-[10px] font-bold text-emerald-300 mt-1.5">Videoyu İzle ↗</span>
                                  </div>
                                </a>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </>
                  );
                })()}
              </div>
            )}

            {studentTab === 'documents' && (() => {
              const myDocs = nonVideoDocs.filter(
                d => !d.targetStudentIds?.length || d.targetStudentIds.includes(currentStudentUser.id)
              );
              const availableCats = categories.filter(cat => myDocs.some(d => d.category === cat));
              const q = studentDocSearch.trim().toLocaleLowerCase('tr-TR');
              const filteredDocs = myDocs.filter(d => {
                const matchCat = studentDocCategory === 'all' || d.category === studentDocCategory;
                if (!matchCat) return false;
                if (!q) return true;
                return (
                  String(d.title || '').toLocaleLowerCase('tr-TR').includes(q) ||
                  String(d.category || '').toLocaleLowerCase('tr-TR').includes(q) ||
                  String(d.fileName || '').toLocaleLowerCase('tr-TR').includes(q) ||
                  String(d.teacherNotes || '').toLocaleLowerCase('tr-TR').includes(q)
                );
              });

              return (
                <div className="space-y-6 bg-slate-950/65 p-5 sm:p-6 rounded-3xl border border-white/10 backdrop-blur-xl shadow-2xl">
                  {/* Üst Başlık & Arama */}
                  <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                    <div>
                      <h3 className="text-lg sm:text-xl font-black text-white flex items-center gap-2 tracking-tight">
                        <BookOpen className="h-5 w-5 text-amber-400" />
                        <span>Ders Kitaplığı</span>
                      </h3>
                      <p className="text-xs text-slate-400 mt-1">
                        PDF dokümanlar, çalışma kağıtları ve öğretmen notlarını kolayca bulup açabilirsin.
                      </p>
                    </div>

                    <div className="relative w-full md:w-80">
                      <input
                        type="text"
                        value={studentDocSearch}
                        onChange={(e) => setStudentDocSearch(e.target.value)}
                        placeholder="Doküman, konu veya not ara..."
                        className="w-full bg-slate-900/90 border border-white/10 rounded-xl pl-4 pr-9 py-2.5 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400/70 transition-colors"
                      />
                      {studentDocSearch && (
                        <button
                          type="button"
                          onClick={() => setStudentDocSearch('')}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white text-xs cursor-pointer"
                          title="Aramayı temizle"
                        >
                          ✕
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Kategori Filtre Çubuğu */}
                  {myDocs.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setStudentDocCategory('all')}
                        className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                          studentDocCategory === 'all'
                            ? 'bg-amber-500 text-slate-950 border-amber-400 shadow-lg shadow-amber-500/15'
                            : 'bg-slate-900/80 text-slate-300 border-white/10 hover:bg-slate-800 hover:text-white'
                        }`}
                      >
                        Tümü ({myDocs.length})
                      </button>
                      {availableCats.map(cat => {
                        const cnt = myDocs.filter(d => d.category === cat).length;
                        const active = studentDocCategory === cat;
                        return (
                          <button
                            key={cat}
                            type="button"
                            onClick={() => setStudentDocCategory(cat)}
                            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                              active
                                ? 'bg-amber-500 text-slate-950 border-amber-400 shadow-lg shadow-amber-500/15'
                                : 'bg-slate-900/80 text-slate-300 border-white/10 hover:bg-slate-800 hover:text-white'
                            }`}
                          >
                            {cat} ({cnt})
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {/* Kartlar */}
                  {filteredDocs.length === 0 ? (
                    <div className="p-10 text-center bg-slate-900/50 rounded-2xl border border-dashed border-white/15 space-y-2">
                      <BookOpen className="h-8 w-8 text-slate-600 mx-auto" />
                      <p className="text-sm font-bold text-slate-300">
                        {myDocs.length === 0 ? 'Henüz eklenmiş doküman yok.' : 'Aramana uygun doküman bulunamadı.'}
                      </p>
                      {(studentDocSearch || studentDocCategory !== 'all') && (
                        <button
                          type="button"
                          onClick={() => { setStudentDocSearch(''); setStudentDocCategory('all'); }}
                          className="text-xs font-bold text-amber-400 hover:underline cursor-pointer"
                        >
                          Filtreleri temizle
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                      {filteredDocs.map(doc => {
                        const isPdf = doc.type === 'pdf';
                        const isGDoc = doc.type === 'google-doc';
                        return (
                          <div
                            key={doc.id}
                            data-ai-doc={doc.id}
                            className="group relative overflow-hidden bg-slate-900/75 hover:bg-slate-900/95 backdrop-blur-xl p-5 rounded-2xl border border-white/10 hover:border-amber-400/45 transition-all flex flex-col justify-between gap-4 shadow-lg"
                          >
                            <div className={`pointer-events-none absolute inset-x-0 top-0 h-0.5 ${isPdf ? 'bg-gradient-to-r from-rose-500 to-amber-400' : isGDoc ? 'bg-gradient-to-r from-sky-500 to-cyan-400' : 'bg-gradient-to-r from-emerald-500 to-teal-400'}`} />

                            <div className="space-y-2.5">
                              <div className="flex items-center justify-between gap-2">
                                <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${
                                  isPdf
                                    ? 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                                    : isGDoc
                                    ? 'bg-sky-500/15 text-sky-300 border-sky-500/30'
                                    : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                                }`}>
                                  {isPdf ? 'PDF' : isGDoc ? 'Google Doc' : 'Not'}
                                </span>
                                {doc.category && (
                                  <span className="text-[10px] font-semibold text-slate-400 truncate max-w-[140px]">
                                    {doc.category}
                                  </span>
                                )}
                              </div>

                              <h5 className="text-sm sm:text-base font-bold text-white leading-snug group-hover:text-amber-200 transition-colors">
                                {doc.title}
                              </h5>

                              {doc.fileName && (
                                <p className="text-[11px] text-amber-300/90 truncate flex items-center gap-1">
                                  <FileText className="h-3 w-3 shrink-0" />
                                  <span className="truncate">{doc.fileName}</span>
                                </p>
                              )}

                              {doc.teacherNotes && (
                                <p className="text-xs text-slate-300/85 bg-slate-950/60 p-3 rounded-xl border border-white/5 line-clamp-3 leading-relaxed">
                                  {doc.teacherNotes}
                                </p>
                              )}
                            </div>

                            <div className="flex justify-end pt-1">
                              <a
                                href={doc.url}
                                target={isPdf ? undefined : '_blank'}
                                download={isPdf ? doc.fileName || 'dokuman.pdf' : undefined}
                                rel="noreferrer"
                                className="inline-flex items-center gap-1.5 bg-gradient-to-r from-amber-500 to-orange-500 hover:brightness-110 text-slate-950 text-xs px-4 py-2 rounded-xl font-black transition-all shadow-lg shadow-amber-500/15"
                              >
                                <span>{isPdf ? 'İndir' : 'Aç'}</span>
                                <ExternalLink className="h-3.5 w-3.5" />
                              </a>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })()}

            {studentTab === 'assignments' && (
              <HomeworkSubmission
                studentId={currentStudentUser.id}
                studentName={currentStudentUser.name}
                assignments={assignments.filter(a => a.studentId === currentStudentUser.id || a.studentId === 'all')}
                uploadFile={async (file: File) => {
                  const fd = new FormData();
                  fd.append('file', file);
                  fd.append('upload_preset', 'derslik');
                  const res = await fetch('https://api.cloudinary.com/v1_1/vnpkeqxg/auto/upload', {
                    method: 'POST',
                    body: fd,
                  });
                  if (!res.ok) {
                    const errData = await res.json().catch(() => ({}));
                    throw new Error(errData?.error?.message || `Yükleme hatası: ${res.status}`);
                  }
                  const d = await res.json();
                  return d.secure_url;
                }}
                onCompleteHomework={async ({ assignment, uploadedFileUrls, studentNotes, submissionUrl, submittedAt, viaPhone }) => {
                  const updatedAssign = {
                    ...assignment,
                    status: 'Tamamlandı' as const,
                    submissionUrl,
                    submissionFiles: uploadedFileUrls,
                    studentNotes,
                    submittedAt,
                  };
                  setAssignments(prev => prev.map(a => (a.id === assignment.id ? updatedAssign : a)));
                  await saveDocToFirebase('assignments', updatedAssign.id, updatedAssign);
                  if (!viaPhone) {
                    const photoInfo = uploadedFileUrls.length > 0 ? ` (${uploadedFileUrls.length} dosya eklendi)` : '';
                    const noteInfo = studentNotes && studentNotes !== 'Ödev tamamlandı.' ? ` — Not: ${studentNotes}` : '';
                    notifyTelegram(
                      '✅ Ödevini Tamamladı',
                      currentStudentUser.name,
                      `"${updatedAssign.title}"${photoInfo}${noteInfo}`
                    );
                  }
                }}
              />
            )}

            {studentTab === 'exams' && (
              <div className="space-y-6 bg-slate-950/80 p-6 rounded-2xl border border-slate-700/50 backdrop-blur">
                <h3 className="text-lg font-bold text-white flex items-center space-x-2">
                  <Target className="h-5 w-5 text-blue-400" />
                  <span>🎯 Sınav Merkezi</span>
                </h3>
                {exams.length === 0 ? (
                  <p className="text-xs text-slate-500 py-8 text-center">Aktif sınav yok.</p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {exams.map(ex => (
                      <div key={ex.id} className="bg-gradient-to-br from-slate-900 to-slate-800 p-4 rounded-xl border border-slate-700 space-y-3">
                        <span className="text-[10px] bg-gradient-to-r from-blue-500/20 to-cyan-500/20 text-blue-400 border border-blue-500/30 px-2 py-0.5 rounded font-bold">{ex.category}</span>
                        <h4 className="text-sm font-bold text-white">{ex.title}</h4>
                        <p className="text-xs text-slate-400">{ex.description}</p>
                        <a href={ex.examUrl} target="_blank" rel="noreferrer" className="bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-700 hover:to-cyan-700 text-white font-bold text-xs px-4 py-2 rounded-lg transition-colors inline-flex items-center space-x-1">
                          <span>Sınava Gir</span><ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {studentTab === 'calendar' && (
              <div className="space-y-6 bg-slate-950/80 p-6 rounded-2xl border border-slate-700/50 backdrop-blur">
                <h3 className="text-lg font-bold text-white flex items-center space-x-2">
                  <Calendar className="h-5 w-5 text-purple-400" />
                  <span>📅 Ders Programı</span>
                </h3>
                {events.length === 0 ? (
                  <p className="text-xs text-slate-500 py-6 text-center">Takvim boş.</p>
                ) : (
                  <div className="space-y-3">
                    {events.filter(e =>
  e.studentId === currentStudentUser.id ||
  e.studentId === 'all' ||
  !e.studentId
).map(e => (
                      <div key={e.id} className="p-3.5 bg-slate-900 rounded-xl border border-slate-700">
                        <div className="flex items-center space-x-2">
                          <span className={`text-[9px] px-1.5 py-0.2 rounded font-mono ${e.status.includes('Ders Yapıldı') ? 'bg-slate-950 text-slate-400 border border-slate-700' : 'bg-gradient-to-r from-purple-500/20 to-violet-500/20 text-purple-300 border border-purple-500/30'}`}>{e.status}</span>
                          <span className="text-xs font-bold text-white">{e.date} - {e.time}</span>
                        </div>
                        <h4 className="text-sm font-bold text-slate-200 mt-1">{e.title}</h4>
                        <p className="text-xs text-slate-400">{e.description}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* PARENT DASHBOARD - COLORFUL WITH RECORDINGS */}
        {currentRole === 'parent' && currentParentUser && (
          <div className="space-y-8 animate-fadeIn">
            <div className="bg-gradient-to-r from-rose-600 via-pink-600 to-purple-600 p-6 rounded-3xl shadow-xl border border-rose-400/30 text-white relative overflow-hidden">
              <div className="absolute top-0 right-0 w-64 h-64 bg-white/10 rounded-full blur-3xl"></div>
              <div className="space-y-2 relative z-10">
                <span className="bg-white/20 text-white text-[10px] font-bold px-3 py-1 rounded-full uppercase tracking-wider backdrop-blur">Veli Paneli</span>
                <h2 className="text-2xl sm:text-3xl font-black">Hoş Geldiniz, {currentParentUser.name}! ❤️</h2>
                <p className="text-rose-100 text-xs sm:text-sm max-w-2xl">Çocuğunuzun akademik durumunu, ders kayıtlarını ve ekran kayıtlarını buradan takip edebilirsiniz.</p>
              </div>
            </div>

            <div className="bg-slate-950/60 p-1.5 rounded-2xl border border-white/10 flex flex-wrap gap-1 backdrop-blur-xl shadow-xl">
              <button onClick={() => setParentTab('dashboard')} className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${parentTab === 'dashboard' ? 'bg-gradient-to-r from-rose-500 to-pink-500 text-white shadow-lg' : 'text-slate-400 hover:text-white hover:bg-slate-800'}`}>🏠 Genel Bakış</button>
              <button onClick={() => setParentTab('student-status')} className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${parentTab === 'student-status' ? 'bg-gradient-to-r from-rose-500 to-pink-500 text-white shadow-lg' : 'text-slate-400 hover:text-white hover:bg-slate-800'}`}>📊 Durum</button>
              <button onClick={() => setParentTab('recordings')} className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${parentTab === 'recordings' ? 'bg-gradient-to-r from-rose-500 to-pink-500 text-white shadow-lg' : 'text-slate-400 hover:text-white hover:bg-slate-800'}`}>🎥 Ders Kayıtları</button>
              <button onClick={() => setParentTab('calendar')} className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${parentTab === 'calendar' ? 'bg-gradient-to-r from-rose-500 to-pink-500 text-white shadow-lg' : 'text-slate-400 hover:text-white hover:bg-slate-800'}`}>📅 Takvim</button>
            </div>

            {parentTab === 'dashboard' && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {getLinkedStudents(currentParentUser).map(student => {
                    const perf = getStudentPerformance(student.id);
                    const recordings = events.filter(e => e.recordingUrl).length;
                    return (
                      <div key={student.id} className="bg-gradient-to-br from-slate-950 to-slate-900 p-6 rounded-2xl border border-rose-500/30 space-y-4">
                        <div className="flex items-center space-x-3">
                          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-400 to-orange-400 text-slate-950 font-bold flex items-center justify-center text-lg">
                            {student.name.charAt(0)}
                          </div>
                          <div>
                            <h3 className="text-lg font-bold text-white">{student.name}</h3>
                            <p className="text-xs text-slate-400">@{student.username} • {student.createdAt}</p>
                          </div>
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                          <div className="bg-slate-900 p-3 rounded-xl border border-slate-700 text-center">
                            <p className="text-2xl font-black text-amber-400">{perf.percentage}%</p>
                            <p className="text-[10px] text-slate-400">Başarı</p>
                          </div>
                          <div className="bg-slate-900 p-3 rounded-xl border border-slate-700 text-center">
                            <p className="text-2xl font-black text-emerald-400">{perf.done}/{perf.total}</p>
                            <p className="text-[10px] text-slate-400">Ödev</p>
                          </div>
                          <div className="bg-slate-900 p-3 rounded-xl border border-slate-700 text-center">
                            <p className="text-2xl font-black text-blue-400">{nonVideoDocs.length}</p>
                            <p className="text-[10px] text-slate-400">Doküman</p>
                          </div>
                          <div className="bg-slate-900 p-3 rounded-xl border border-slate-700 text-center">
                            <p className="text-2xl font-black text-purple-400">{recordings}</p>
                            <p className="text-[10px] text-slate-400">Kayıt</p>
                          </div>
                        </div>
                        <div className="w-full bg-slate-900 rounded-full h-4 overflow-hidden border border-slate-700">
                          <div className="bg-gradient-to-r from-rose-500 via-pink-500 to-purple-500 h-full rounded-full transition-all" style={{ width: `${Math.max(perf.percentage, 3)}%` }}></div>
                        </div>
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-400">{perf.percentage === 100 ? '🔥 Mükemmel!' : perf.percentage > 70 ? '👍 İyi' : perf.percentage > 40 ? '📈 Gelişim' : '⚠️ Destek'}</span>
                          <span className="text-slate-500">{recordings} kayıt</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
                {getLinkedStudents(currentParentUser).length === 0 && (
                  <div className="p-12 text-center text-slate-500 bg-slate-950 rounded-xl border border-dashed border-slate-700">
                    <Users className="h-8 w-8 text-slate-700 mx-auto" />
                    <p className="text-sm mt-2">Henüz öğrenciyle eşleştirilmemiş.</p>
                  </div>
                )}
              </div>
            )}

            {parentTab === 'student-status' && (
              <div className="space-y-6 bg-slate-950/80 p-6 rounded-2xl border border-slate-700/50 backdrop-blur">
                <h3 className="text-lg font-bold text-white flex items-center space-x-2">
                  <BarChart3 className="h-5 w-5 text-rose-400" />
                  <span>📊 Öğrenci Durumu</span>
                </h3>
                {getLinkedStudents(currentParentUser).map(student => {
                  const perf = getStudentPerformance(student.id);
                  const studentAssignments = assignments.filter(a => a.studentId === student.id || a.studentId === 'all');
                  return (
                    <div key={student.id} className="space-y-4">
                      <div className="flex items-center space-x-3 bg-slate-900 p-4 rounded-xl border border-slate-700">
                        <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-amber-400 to-orange-400 text-slate-950 font-bold flex items-center justify-center">{student.name.charAt(0)}</div>
                        <div>
                          <h4 className="text-base font-bold text-white">{student.name}</h4>
                          <p className="text-xs text-slate-400">@{student.username}</p>
                        </div>
                      </div>
                      <div className="bg-slate-900 p-4 rounded-xl border border-slate-700 space-y-3">
                        <div className="flex justify-between items-center text-xs">
                          <span className="text-slate-300 font-bold">Başarı</span>
                          <span className="text-amber-400 font-bold">%{perf.percentage}</span>
                        </div>
                        <div className="w-full bg-slate-950 rounded-full h-5 overflow-hidden border border-slate-700">
                          <div className="bg-gradient-to-r from-rose-500 via-amber-500 to-emerald-400 h-full rounded-full transition-all" style={{ width: `${Math.max(perf.percentage, 3)}%` }}></div>
                        </div>
                        <div className="grid grid-cols-3 gap-3 text-center text-xs">
                          <div className="bg-slate-950 p-2 rounded border border-slate-700">
                            <p className="text-emerald-400 font-bold">{studentAssignments.filter(a => a.status === 'Tamamlandı').length}</p>
                            <p className="text-slate-400">Tamamlandı</p>
                          </div>
                          <div className="bg-slate-950 p-2 rounded border border-slate-700">
                            <p className="text-amber-400 font-bold">{studentAssignments.filter(a => a.status === 'Bekliyor').length}</p>
                            <p className="text-slate-400">Bekliyor</p>
                          </div>
                          <div className="bg-slate-950 p-2 rounded border border-slate-700">
                            <p className="text-blue-400 font-bold">{nonVideoDocs.length}</p>
                            <p className="text-slate-400">Doküman</p>
                          </div>
                        </div>
                      </div>
                      <div className="bg-slate-900 p-4 rounded-xl border border-slate-700 space-y-3">
                        <h5 className="text-xs font-bold text-slate-300 uppercase">Ödevler</h5>
                        {studentAssignments.length === 0 ? (
                          <p className="text-xs text-slate-500">Ödev yok.</p>
                        ) : (
                          <div className="space-y-2">
                            {studentAssignments.map(a => (
                              <div key={a.id} className="p-3 bg-slate-950 rounded-lg border border-slate-700 flex items-center justify-between">
                                <div>
                                  <p className="text-xs font-bold text-white">{a.title}</p>
                                  <p className="text-[10px] text-slate-400">Son: {a.dueDate}</p>
                                  {a.submittedAt && <p className="text-[10px] text-emerald-400">Teslim: {a.submittedAt}</p>}
                                </div>
                                <span className={`px-2 py-1 rounded text-[10px] font-bold ${a.status === 'Tamamlandı' ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' : 'bg-amber-500/20 text-amber-400 border border-amber-500/30'}`}>{a.status}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {parentTab === 'recordings' && (
              <div className="space-y-6 bg-slate-950/80 p-6 rounded-2xl border border-slate-700/50 backdrop-blur">
                <div>
                  <h3 className="text-lg font-bold text-white flex items-center space-x-2">
                    <MonitorPlay className="h-5 w-5 text-blue-400" />
                    <span>🎥 Ders Ekran Kayıtları</span>
                  </h3>
                  <p className="text-xs text-slate-400 mt-1">Öğretmen tarafından eklenen ders kayıtlarını buradan izleyebilirsiniz.</p>
                </div>
                {events.filter(e => e.recordingUrl).length === 0 ? (
                  <div className="p-12 text-center text-slate-500 bg-slate-900/50 rounded-xl border border-dashed border-slate-700">
                    <Video className="h-8 w-8 text-slate-700 mx-auto" />
                    <p className="text-sm mt-2">Henüz ders kaydı yok.</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {events.filter(e => e.recordingUrl).map(evt => (
                      <div key={evt.id} className="bg-slate-900 rounded-xl border border-slate-700 overflow-hidden">
                        <div className="p-4 flex items-center justify-between cursor-pointer hover:bg-slate-950/50 transition-colors" onClick={() => setExpandedRecordingId(expandedRecordingId === evt.id ? null : evt.id)}>
                          <div className="flex items-center space-x-3">
                            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500/20 to-cyan-500/20 border border-blue-500/30 flex items-center justify-center">
                              <MonitorPlay className="h-5 w-5 text-blue-400" />
                            </div>
                            <div>
                              <h4 className="text-sm font-bold text-white">{evt.title}</h4>
                              <p className="text-[10px] text-slate-400">{evt.date} • {evt.time}</p>
                            </div>
                          </div>
                          <div className="flex items-center space-x-3">
                            <span className="text-[10px] bg-gradient-to-r from-emerald-500/20 to-teal-500/20 text-emerald-400 px-2 py-0.5 rounded font-bold border border-emerald-500/30">KAYIT</span>
                            {expandedRecordingId === evt.id ? <ChevronUp className="h-4 w-4 text-slate-400" /> : <ChevronDown className="h-4 w-4 text-slate-400" />}
                          </div>
                        </div>
                        {expandedRecordingId === evt.id && (
                          <div className="px-4 pb-4 space-y-3 border-t border-slate-700 pt-3">
                            <p className="text-xs text-slate-300">{evt.description}</p>
                            {evt.teacherSummary && (
                              <div className="p-3 bg-emerald-500/10 rounded-lg border border-emerald-500/20 text-xs">
                                <span className="font-bold text-emerald-300">💡 Not:</span>
                                <p className="text-slate-300 mt-1">{evt.teacherSummary}</p>
                              </div>
                            )}
                            <div className="flex items-center space-x-3">
                              <a href={evt.recordingUrl} target="_blank" rel="noreferrer" className="bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-700 hover:to-cyan-700 text-white font-bold text-xs px-4 py-2 rounded-lg transition-colors inline-flex items-center space-x-2">
                                <MonitorPlay className="h-4 w-4" />
                                <span>Kaydı İzle</span>
                                <ExternalLink className="h-3.5 w-3.5" />
                              </a>
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {parentTab === 'calendar' && (
              <div className="space-y-6 bg-slate-950/80 p-6 rounded-2xl border border-slate-700/50 backdrop-blur">
                <h3 className="text-lg font-bold text-white flex items-center space-x-2">
                  <Calendar className="h-5 w-5 text-purple-400" />
                  <span>📅 Takvim</span>
                </h3>
                {events.length === 0 ? (
                  <p className="text-xs text-slate-500 py-6 text-center">Takvim boş.</p>
                ) : (
                  <div className="space-y-3">
                    {events.map(e => (
                      <div key={e.id} className="p-3.5 bg-slate-900 rounded-xl border border-slate-700">
                        <div className="flex items-center space-x-2">
                          <span className={`text-[9px] px-1.5 py-0.2 rounded font-mono ${e.status.includes('Ders Yapıldı') ? 'bg-slate-950 text-slate-400 border border-slate-700' : 'bg-gradient-to-r from-purple-500/20 to-violet-500/20 text-purple-300 border border-purple-500/30'}`}>{e.status}</span>
                          <span className="text-xs font-bold text-white">{e.date} - {e.time}</span>
                        </div>
                        <h4 className="text-sm font-bold text-slate-200 mt-1">{e.title}</h4>
                        <p className="text-xs text-slate-400">{e.description}</p>
                        {e.recordingUrl && (
                          <a href={e.recordingUrl} target="_blank" rel="noreferrer" className="text-xs text-blue-400 hover:underline mt-2 inline-flex items-center space-x-1">
                            <MonitorPlay className="h-3 w-3" /><span>Kaydı İzle</span>
                          </a>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

          </div>
        )}

      </main>

      {currentRole === 'teacher' && (
        <AiAssistant
          students={students}
          parents={parents}
          documents={documents}
          categories={categories}
          assignments={assignments}
          exams={exams}
          events={events}
          aiLogsCount={aiLogs.length}
          currentTab={teacherTab === 'addFile' ? 'aiLogs' : teacherTab}
          onNavigate={(tab, subTab) => {
            setTeacherTab(tab);
            if (tab === 'aiLogs' && subTab) {
              setAiMgmtTab(subTab);
            }
          }}
          onFillAssignment={(d) => {
            setAssignStudentId(d.studentId);
            setAssignTitle(d.title);
            if (d.dueDate) setAssignDueDate(d.dueDate);
            setAssignDesc(d.description);
          }}
          onFillEvent={(d) => {
            setCalStudentId(d.studentId);
            setCalTitle(d.title);
            if (d.date) setCalDate(d.date);
            if (d.time) setCalTime(d.time);
            setCalDesc(d.description);
          }}
          onFillStudent={(d) => {
            setNewStudentName(d.name);
            setNewStudentUser(d.username);
            setNewStudentPass(d.password);
          }}
          onFillParent={(d) => {
            setNewParentName(d.name);
            setNewParentUser(d.username);
            setNewParentPass(d.password);
            if (d.linkedStudentIds?.length) setNewParentLinkedStudents(d.linkedStudentIds);
          }}
          onFillExam={(d) => {
            setExamTitle(d.title);
            if (d.category) setExamCat(d.category);
            setExamUrl(d.url);
          }}
          onCreateDocuments={async (items) => {
            let count = 0;
            const created: DocumentItem[] = [];
            for (let i = 0; i < items.length; i++) {
              const it = items[i];
              const id = `doc_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 5)}`;
              const newDoc: DocumentItem = {
                id,
                title: it.title,
                category: it.category || categories[0] || 'Genel',
                type: it.type || 'note',
                url: it.url || '',
                teacherNotes: it.teacherNotes || '',
                createdAt: new Date().toLocaleDateString('tr-TR'),
                targetStudentIds: it.targetStudentIds || [],
              };
              await saveDocToFirebase('documents', id, newDoc);
              created.push(newDoc);
              count++;
            }
            if (created.length) {
              setDocuments(prev => [...prev, ...created]);
            }
            return count;
          }}
          onUpdateDocuments={async (items) => {
            let count = 0;
            const updatedMap = new Map<string, DocumentItem>();
            for (const it of items) {
              const existing = documents.find(d => d.id === it.docId);
              if (!existing || existing.type === 'video') continue;
              const nextDoc: DocumentItem = {
                ...existing,
                ...(it.title !== undefined ? { title: it.title } : {}),
                ...(it.category !== undefined ? { category: it.category } : {}),
                ...(it.teacherNotes !== undefined ? { teacherNotes: it.teacherNotes } : {}),
                ...(it.url !== undefined ? { url: it.url } : {}),
                ...(it.targetStudentIds !== undefined ? { targetStudentIds: it.targetStudentIds } : {}),
              };
              await saveDocToFirebase('documents', nextDoc.id, nextDoc);
              updatedMap.set(nextDoc.id, nextDoc);
              count++;
            }
            if (updatedMap.size > 0) {
              setDocuments(prev => prev.map(d => updatedMap.get(d.id) || d));
            }
            return count;
          }}
          onDeleteDocuments={async (docIds) => {
            const safeIds = docIds.filter(id => {
              const found = documents.find(d => d.id === id);
              return found && found.type !== 'video';
            });
            for (const id of safeIds) {
              await deleteDocFromFirebase('documents', id);
            }
            if (safeIds.length > 0) {
              const delSet = new Set(safeIds);
              setDocuments(prev => prev.filter(d => !delSet.has(d.id)));
            }
            return safeIds.length;
          }}
          onCreateCategories={async (names) => {
            const uniqueNew = Array.from(new Set(names.map(n => n.trim()).filter(n => n && !categories.includes(n))));
            if (uniqueNew.length === 0) return 0;
            const merged = [...categories, ...uniqueNew];
            setCategories(merged);
            for (const name of uniqueNew) {
              await saveDocToFirebase('categories', name, { name });
            }
            return uniqueNew.length;
          }}
          onDeleteCategories={async (names) => {
            const targets = names.map(n => n.trim()).filter(n => categories.includes(n));
            for (const name of targets) {
              await deleteDocFromFirebase('categories', name);
            }
            if (targets.length > 0) {
              const delSet = new Set(targets);
              setCategories(prev => prev.filter(c => !delSet.has(c)));
            }
            return targets.length;
          }}
          onCreateAssignments={async (items) => {
            const created: Assignment[] = [];
            for (let i = 0; i < items.length; i++) {
              const it = items[i];
              const id = `assign_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 5)}`;
              const newAssign: Assignment = {
                id,
                studentId: it.studentId || 'all',
                title: it.title,
                description: it.description || 'Detaylı açıklama belirtilmedi.',
                dueDate: it.dueDate || new Date().toISOString().slice(0, 10),
                status: 'Bekliyor',
              };
              await saveDocToFirebase('assignments', id, newAssign);
              created.push(newAssign);
            }
            if (created.length > 0) {
              setAssignments(prev => [...created, ...prev]);
            }
            return created.length;
          }}
          onDeleteAssignments={async (ids) => {
            const validIds = ids.filter(id => assignments.some(a => a.id === id));
            for (const id of validIds) {
              await deleteDocFromFirebase('assignments', id);
            }
            if (validIds.length > 0) {
              const delSet = new Set(validIds);
              setAssignments(prev => prev.filter(a => !delSet.has(a.id)));
            }
            return validIds.length;
          }}
          onCreateExams={async (items) => {
            const created: ExamItem[] = [];
            for (let i = 0; i < items.length; i++) {
              const it = items[i];
              const id = `exam_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 5)}`;
              const newExam: ExamItem = {
                id,
                title: it.title,
                category: it.category || 'Genel Deneme Sınavı',
                examUrl: it.url || '',
                description: 'Sınav süresi öğretmen tarafından yönetilir.',
                createdAt: new Date().toLocaleDateString('tr-TR'),
              };
              await saveDocToFirebase('exams', id, newExam);
              created.push(newExam);
            }
            if (created.length > 0) {
              setExams(prev => [...created, ...prev]);
            }
            return created.length;
          }}
          onDeleteExams={async (ids) => {
            const validIds = ids.filter(id => exams.some(e => e.id === id));
            for (const id of validIds) {
              await deleteDocFromFirebase('exams', id);
            }
            if (validIds.length > 0) {
              const delSet = new Set(validIds);
              setExams(prev => prev.filter(e => !delSet.has(e.id)));
            }
            return validIds.length;
          }}
          onDeleteEvents={async (ids) => {
            const validIds = ids.filter(id => events.some(e => e.id === id));
            for (const id of validIds) {
              await deleteDocFromFirebase('events', id);
            }
            if (validIds.length > 0) {
              const delSet = new Set(validIds);
              setEvents(prev => prev.filter(e => !delSet.has(e.id)));
            }
            return validIds.length;
          }}
          onDeleteStudents={async (ids) => {
            const validIds = ids.filter(id => students.some(s => s.id === id));
            for (const id of validIds) {
              await deleteDocFromFirebase('students', id);
              const relatedAssigns = assignments.filter(a => a.studentId === id);
              for (const a of relatedAssigns) {
                await deleteDocFromFirebase('assignments', a.id);
              }
            }
            if (validIds.length > 0) {
              const delSet = new Set(validIds);
              setStudents(prev => prev.filter(s => !delSet.has(s.id)));
              setAssignments(prev => prev.filter(a => !delSet.has(a.studentId)));
            }
            return validIds.length;
          }}
          onDeleteParents={async (ids) => {
            const validIds = ids.filter(id => parents.some(p => p.id === id));
            for (const id of validIds) {
              await deleteDocFromFirebase('parents', id);
            }
            if (validIds.length > 0) {
              const delSet = new Set(validIds);
              setParents(prev => prev.filter(p => !delSet.has(p.id)));
            }
            return validIds.length;
          }}
          onUpdateVideos={async (items) => {
            let count = 0;
            const updatedMap = new Map<string, DocumentItem>();
            for (const it of items) {
              const existing = documents.find(d => d.id === it.videoId && d.type === 'video');
              if (!existing) continue;
              const nextDoc: DocumentItem = {
                ...existing,
                ...(it.title !== undefined ? { title: it.title } : {}),
                ...(it.teacherNotes !== undefined ? { teacherNotes: it.teacherNotes } : {}),
              };
              await saveDocToFirebase('documents', nextDoc.id, nextDoc);
              updatedMap.set(nextDoc.id, nextDoc);
              count++;
            }
            if (updatedMap.size > 0) {
              setDocuments(prev => prev.map(d => updatedMap.get(d.id) || d));
            }
            return count;
          }}
          onDeleteVideos={async (ids) => {
            const safeIds = ids.filter(id => {
              const found = documents.find(d => d.id === id);
              return found && found.type === 'video';
            });
            for (const id of safeIds) {
              await deleteDocFromFirebase('documents', id);
            }
            if (safeIds.length > 0) {
              const delSet = new Set(safeIds);
              setDocuments(prev => prev.filter(d => !delSet.has(d.id)));
            }
            return safeIds.length;
          }}
          onDeleteAllAiLogs={async () => {
            const count = aiLogs.length;
            for (const log of aiLogs) {
              await deleteDocFromFirebase('aiLogs', log.id);
            }
            setAiLogs([]);
            return count;
          }}
        />
      )}

      {currentRole === 'student' && currentStudentUser && (
        <StudentAi
          studentName={currentStudentUser.name}
          assignments={assignments.filter(a => a.studentId === currentStudentUser.id || a.studentId === 'all')}
          documents={documents}
          onNavigate={setStudentTab}
          onLogChat={async (userText, aiReply) => {
            try {
              const id = `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
              await setDoc(doc(db, 'aiLogs', id), {
                id,
                studentId: currentStudentUser.id,
                studentName: currentStudentUser.name,
                userText,
                aiReply,
                createdAt: new Date().toLocaleString('tr-TR'),
                timestamp: Date.now(),
              });
              notifyTelegram(
                '🤖 Çalışma Arkadaşına Sordu',
                currentStudentUser.name,
                `"${userText.slice(0, 300)}"`
              );
            } catch (e) {
              console.warn('AI sohbet kaydı yazılamadı:', e);
            }
          }}
        />
      )}

      {/* FOOTER */}
      <footer className="mt-12 border-t border-white/10 bg-slate-950/40 py-5 backdrop-blur-xl relative z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-slate-400">
          <div className="flex items-center gap-2">
            <span className="font-black text-white tracking-tight">DERSLİKE</span>
            <span className="text-slate-600">•</span>
            <span>Türkçe • Ahmet Şahin © 2026</span>
          </div>
          {currentRole !== 'guest' && (
            <button
              onClick={() => setCurrentRole('guest')}
              className="text-slate-300 hover:text-white transition-colors font-semibold cursor-pointer"
            >
              Giriş Ekranına Dön
            </button>
          )}
        </div>
      </footer>

    </div>
  );
}
