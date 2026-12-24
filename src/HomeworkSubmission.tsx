import React, { useEffect, useMemo, useRef, useState } from 'react';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import {
  AlertTriangle,
  ArrowLeft,
  Camera,
  CheckCircle2,
  ClipboardList,
  Clock,
  ExternalLink,
  FileText,
  ImagePlus,
  Loader2,
  QrCode,
  Send,
  Smartphone,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { db } from './firebase';

export interface HomeworkItem {
  id: string;
  studentId: string;
  title: string;
  description: string;
  dueDate: string;
  status: 'Bekliyor' | 'Tamamlandı';
  submissionUrl?: string;
  submissionFiles?: string[];
  studentNotes?: string;
  submittedAt?: string;
}

interface HomeworkSubmissionProps {
  studentId: string;
  studentName: string;
  assignments: HomeworkItem[];
  uploadFile: (file: File) => Promise<string>;
  onCompleteHomework: (payload: {
    assignment: HomeworkItem;
    uploadedFileUrls: string[];
    studentNotes: string;
    submissionUrl: string;
    submittedAt: string;
    viaPhone?: boolean;
  }) => Promise<void>;
}

function getDueBadge(dueDate: string, status: string) {
  if (status === 'Tamamlandı') {
    return {
      label: 'Teslim Edildi',
      cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40',
      icon: CheckCircle2,
    };
  }
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const parsed = new Date(dueDate);
  if (!Number.isNaN(parsed.getTime())) {
    parsed.setHours(0, 0, 0, 0);
    const diffDays = Math.round((parsed.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
    if (diffDays < 0) {
      return {
        label: 'Süresi Geçti',
        cls: 'bg-rose-500/15 text-rose-300 border-rose-500/40',
        icon: AlertTriangle,
      };
    }
    if (diffDays === 0) {
      return {
        label: 'Son Gün!',
        cls: 'bg-amber-500/20 text-amber-300 border-amber-500/50',
        icon: Clock,
      };
    }
    if (diffDays <= 2) {
      return {
        label: `${diffDays} gün kaldı`,
        cls: 'bg-amber-500/15 text-amber-300 border-amber-500/40',
        icon: Clock,
      };
    }
  }
  return {
    label: 'Bekliyor',
    cls: 'bg-sky-500/15 text-sky-300 border-sky-500/40',
    icon: Clock,
  };
}

function isPdfUrl(url: string) {
  return /\.pdf(\?|$)/i.test(url) || url.includes('/raw/upload/');
}

export const HomeworkSubmission: React.FC<HomeworkSubmissionProps> = ({
  studentId,
  studentName,
  assignments,
  uploadFile,
  onCompleteHomework,
}) => {
  const [filter, setFilter] = useState<'all' | 'pending' | 'completed'>('all');
  const [isDesktop, setIsDesktop] = useState(false);

  // Modal state
  const [activeAssign, setActiveAssign] = useState<HomeworkItem | null>(null);
  const [step, setStep] = useState<'choose' | 'file' | 'qr'>('choose');

  // Direct file upload state
  const [files, setFiles] = useState<Array<{ file: File; previewUrl: string | null; isPdf: boolean }>>([]);
  const [notes, setNotes] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [statusText, setStatusText] = useState('');
  const [errorText, setErrorText] = useState('');

  // QR mobile upload state
  const [qrSessionId, setQrSessionId] = useState<string | null>(null);
  const [qrUrl, setQrUrl] = useState('');
  const [qrCreating, setQrCreating] = useState(false);
  const [qrSynced, setQrSynced] = useState(false);

  // UI feedback
  const [successBanner, setSuccessBanner] = useState('');
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);

  // "Telefondan Al" sadece bilgisayardan girince görünsün
  useEffect(() => {
    const checkDesktop = () => {
      const finePointer = window.matchMedia?.('(pointer: fine)').matches ?? true;
      const isWide = window.innerWidth >= 768;
      const isMobileUa = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
      setIsDesktop(finePointer && isWide && !isMobileUa);
    };
    checkDesktop();
    window.addEventListener('resize', checkDesktop);
    return () => window.removeEventListener('resize', checkDesktop);
  }, []);

  // QR oturumunu canlı dinle; telefon gönderince bilgisayarda ödevi otomatik tamamla
  useEffect(() => {
    if (!qrSessionId || !activeAssign || step !== 'qr') return;

    let handled = false;
    const unsub = onSnapshot(doc(db, 'mobileUploads', qrSessionId), async (snap) => {
      if (!snap.exists() || handled) return;
      const data = snap.data() as any;
      if (data.status === 'uploaded') {
        handled = true;
        setQrSynced(true);
        const uploadedFileUrls = Array.isArray(data.files) ? data.files : [];
        const submittedAt = data.uploadedAt || new Date().toLocaleString('tr-TR');
        const studentNotes = data.notes || 'Telefondan gönderildi.';

        try {
          await onCompleteHomework({
            assignment: activeAssign,
            uploadedFileUrls,
            studentNotes,
            submissionUrl: uploadedFileUrls[0] || '',
            submittedAt,
            viaPhone: true,
          });
          const title = activeAssign.title;
          setTimeout(() => {
            setActiveAssign(null);
            setStep('choose');
            setQrSessionId(null);
            setQrUrl('');
            setQrSynced(false);
            setSuccessBanner(`Harika ${studentName}! "${title}" ödevin telefondan alındı ve öğretmenin Özetler paneline iletildi.`);
            setTimeout(() => setSuccessBanner(''), 7000);
          }, 1200);
        } catch (err: any) {
          setErrorText(err?.message || 'Ödev kaydedilirken hata oluştu.');
        }
      }
    });

    return () => unsub();
  }, [qrSessionId, activeAssign, step, onCompleteHomework, studentName]);

  const pendingCount = useMemo(
    () => assignments.filter((a) => a.status !== 'Tamamlandı').length,
    [assignments]
  );
  const completedCount = useMemo(
    () => assignments.filter((a) => a.status === 'Tamamlandı').length,
    [assignments]
  );
  const progressPct =
    assignments.length > 0 ? Math.round((completedCount / assignments.length) * 100) : 0;

  const filteredAssignments = useMemo(() => {
    const list =
      filter === 'pending'
        ? assignments.filter((a) => a.status !== 'Tamamlandı')
        : filter === 'completed'
        ? assignments.filter((a) => a.status === 'Tamamlandı')
        : assignments;
    return [...list].sort((a, b) => {
      if (a.status !== b.status) return a.status === 'Bekliyor' ? -1 : 1;
      return String(a.dueDate || '').localeCompare(String(b.dueDate || ''));
    });
  }, [assignments, filter]);

  const clearPreviews = (items: Array<{ file: File; previewUrl: string | null }>) => {
    items.forEach((it) => {
      if (it.previewUrl) {
        try {
          URL.revokeObjectURL(it.previewUrl);
        } catch {
          // yoksay
        }
      }
    });
  };

  const openModal = (assign: HomeworkItem) => {
    clearPreviews(files);
    setActiveAssign(assign);
    setStep('choose');
    setFiles([]);
    setNotes('');
    setErrorText('');
    setStatusText('');
    setQrSessionId(null);
    setQrUrl('');
    setQrSynced(false);
  };

  const closeModal = () => {
    if (submitting || qrCreating) return;
    clearPreviews(files);
    setActiveAssign(null);
    setStep('choose');
    setFiles([]);
    setNotes('');
    setErrorText('');
    setStatusText('');
    setQrSessionId(null);
    setQrUrl('');
    setQrSynced(false);
  };

  const startQrFlow = async () => {
    if (!activeAssign) return;
    setStep('qr');
    setQrCreating(true);
    setQrSynced(false);
    setErrorText('');

    const sid = `hw_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
    const targetUrl = `${window.location.origin}/?mobileUpload=${sid}`;

    try {
      await setDoc(doc(db, 'mobileUploads', sid), {
        id: sid,
        studentId,
        studentName,
        assignmentId: activeAssign.id,
        assignmentTitle: activeAssign.title,
        status: 'waiting',
        createdAt: Date.now(),
        expiresAt: Date.now() + 30 * 60 * 1000, // 30 dakika geçerli
        files: [],
        notes: '',
      });
      setQrSessionId(sid);
      setQrUrl(targetUrl);
    } catch (err: any) {
      setErrorText(err?.message || 'Karekod oluşturulamadı. Firestore kurallarını kontrol edin.');
    } finally {
      setQrCreating(false);
    }
  };

  const addPickedFiles = (pickedList: FileList | File[] | null) => {
    if (!pickedList) return;
    const incoming = Array.from(pickedList);
    const mapped = incoming
      .filter((f) => f.type.startsWith('image/') || f.type === 'application/pdf' || /\.pdf$/i.test(f.name))
      .map((file) => {
        const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
        return {
          file,
          isPdf,
          previewUrl: isPdf ? null : URL.createObjectURL(file),
        };
      });

    if (mapped.length === 0) {
      setErrorText('Lütfen fotoğraf (JPG, PNG, HEIC, WebP) veya PDF dosyası seç.');
      return;
    }
    setErrorText('');
    setFiles((prev) => [...prev, ...mapped]);
  };

  const removeFileAt = (idx: number) => {
    setFiles((prev) => {
      const target = prev[idx];
      if (target?.previewUrl) {
        try {
          URL.revokeObjectURL(target.previewUrl);
        } catch {
          // yoksay
        }
      }
      return prev.filter((_, i) => i !== idx);
    });
  };

  const handleDirectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeAssign || submitting) return;

    const cleanNotes = notes.trim();
    if (files.length === 0 && !cleanNotes) {
      setErrorText('Göndermek için en az bir görsel/PDF ekle veya kısa bir not yaz.');
      return;
    }

    setSubmitting(true);
    setErrorText('');
    const uploadedFileUrls: string[] = [];

    try {
      for (let i = 0; i < files.length; i++) {
        setStatusText(`Dosya yükleniyor... (${i + 1}/${files.length})`);
        const url = await uploadFile(files[i].file);
        uploadedFileUrls.push(url);
      }

      setStatusText('Öğretmene iletiliyor...');
      const submittedAt = new Date().toLocaleString('tr-TR');
      await onCompleteHomework({
        assignment: activeAssign,
        uploadedFileUrls,
        studentNotes: cleanNotes || 'Ödev tamamlandı.',
        submissionUrl: uploadedFileUrls[0] || '',
        submittedAt,
        viaPhone: false,
      });

      const title = activeAssign.title;
      clearPreviews(files);
      setActiveAssign(null);
      setStep('choose');
      setFiles([]);
      setNotes('');
      setStatusText('');
      setSuccessBanner(`Harika ${studentName}! "${title}" ödevin başarıyla öğretmene iletildi.`);
      setTimeout(() => setSuccessBanner(''), 6000);
    } catch (err: any) {
      setErrorText(err?.message || 'Ödev gönderilirken bir hata oluştu. Lütfen tekrar dene.');
      setStatusText('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 bg-slate-950/80 p-5 sm:p-6 rounded-2xl border border-slate-700/50 backdrop-blur">
      {/* Üst Özet Başlık & İlerleme */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h3 className="text-lg font-bold text-white flex items-center gap-2">
            <ClipboardList className="h-5 w-5 text-emerald-400" />
            <span>Ödevlerim</span>
          </h3>
          <p className="text-xs text-slate-400 mt-1">
            Ödevlerini ister buradan dosya seçerek, istersen bilgisayardan karekod okutup telefonundan gönderebilirsin.
          </p>
        </div>

        <div className="bg-slate-900/90 border border-slate-700/80 rounded-xl p-3 min-w-[230px] space-y-2">
          <div className="flex items-center justify-between text-[11px] font-bold">
            <span className="text-amber-300">{pendingCount} Bekleyen</span>
            <span className="text-emerald-300">{completedCount} Tamamlanan</span>
            <span className="text-slate-300">%{progressPct}</span>
          </div>
          <div className="w-full h-2 bg-slate-950 rounded-full overflow-hidden border border-slate-800">
            <div
              className="h-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-all duration-500"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      </div>

      {/* Başarı Bildirimi */}
      {successBanner && (
        <div className="flex items-center justify-between gap-3 bg-emerald-500/15 border border-emerald-500/40 text-emerald-200 px-4 py-3 rounded-xl text-xs font-semibold">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
            <span>{successBanner}</span>
          </div>
          <button type="button" onClick={() => setSuccessBanner('')} className="text-emerald-300 hover:text-white cursor-pointer">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Filtreler */}
      <div className="inline-flex flex-wrap gap-1.5 bg-slate-900 p-1 rounded-xl border border-slate-800">
        {(
          [
            { key: 'all', label: `Tümü (${assignments.length})` },
            { key: 'pending', label: `Bekleyen (${pendingCount})` },
            { key: 'completed', label: `Tamamlanan (${completedCount})` },
          ] as const
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setFilter(tab.key)}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              filter === tab.key
                ? 'bg-emerald-500 text-slate-950 shadow'
                : 'text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Ödev Kartları */}
      {filteredAssignments.length === 0 ? (
        <div className="p-8 text-center text-slate-400 bg-slate-900/50 rounded-2xl border border-dashed border-slate-700 text-xs">
          {filter === 'pending'
            ? 'Harika! Bekleyen ödevin kalmadı.'
            : filter === 'completed'
            ? 'Henüz tamamladığın bir ödev yok.'
            : 'Henüz sana atanmış bir ödev yok.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredAssignments.map((assign) => {
            const badge = getDueBadge(assign.dueDate, assign.status);
            const BadgeIcon = badge.icon;
            const isDone = assign.status === 'Tamamlandı';
            const submittedFiles = Array.isArray(assign.submissionFiles)
              ? assign.submissionFiles.filter(Boolean)
              : [];

            return (
              <div
                key={assign.id}
                data-ai-homework={assign.id}
                className={`p-4 sm:p-5 rounded-2xl border flex flex-col justify-between gap-4 transition-all ${
                  isDone
                    ? 'bg-slate-900/70 border-emerald-500/30'
                    : 'bg-slate-900 border-slate-700 hover:border-amber-500/50'
                }`}
              >
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-bold border ${badge.cls}`}>
                      <BadgeIcon className="h-3 w-3" />
                      {badge.label}
                    </span>
                    <span className="text-slate-400 font-mono">Son: {assign.dueDate || '-'}</span>
                  </div>
                  <h4 className="text-sm sm:text-base font-bold text-white leading-snug">{assign.title}</h4>
                  <p className="text-xs text-slate-300/90 bg-slate-950/70 p-3 rounded-xl border border-slate-800 whitespace-pre-line">
                    {assign.description}
                  </p>
                </div>

                {isDone ? (
                  <div className="space-y-2.5 pt-2 border-t border-slate-800">
                    <div className="flex items-center justify-between text-[11px] text-emerald-300 font-semibold">
                      <span className="inline-flex items-center gap-1">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Teslim edildi
                      </span>
                      <span className="text-slate-400 font-normal">{assign.submittedAt || ''}</span>
                    </div>

                    {assign.studentNotes && (
                      <p className="text-[11px] text-slate-300 bg-slate-950/60 px-2.5 py-2 rounded-lg border border-slate-800">
                        Notun: {assign.studentNotes}
                      </p>
                    )}

                    {submittedFiles.length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {submittedFiles.map((url, i) =>
                          isPdfUrl(url) ? (
                            <a
                              key={`${assign.id}-pdf-${i}`}
                              href={url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 text-[11px] font-bold bg-rose-500/15 text-rose-300 border border-rose-500/40 px-2.5 py-1.5 rounded-lg hover:bg-rose-500/25"
                            >
                              <FileText className="h-3.5 w-3.5" />
                              PDF {i + 1}
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          ) : (
                            <button
                              key={`${assign.id}-img-${i}`}
                              type="button"
                              onClick={() => setLightboxUrl(url)}
                              className="w-14 h-14 rounded-lg overflow-hidden border border-slate-700 hover:border-emerald-400 transition-all cursor-pointer"
                            >
                              <img src={url} alt={`Ödev ${i + 1}`} className="w-full h-full object-cover" />
                            </button>
                          )
                        )}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="pt-1 flex justify-end">
                    <button
                      type="button"
                      onClick={() => openModal(assign)}
                      className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-gradient-to-r from-amber-500 to-orange-500 hover:brightness-110 text-slate-950 font-black px-5 py-2.5 rounded-xl text-xs transition-all cursor-pointer shadow-lg shadow-amber-500/15"
                    >
                      <Upload className="h-4 w-4" />
                      Ödevi Teslim Et
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Ödev Teslim Modalı */}
      {activeAssign && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/85 backdrop-blur-sm">
          <div className="w-full max-w-2xl bg-slate-900 border border-slate-700 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
            {/* Üst Bar */}
            <div className="px-5 py-4 bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 border-b border-slate-700 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                {step !== 'choose' && (
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => { setStep('choose'); setErrorText(''); }}
                    className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer shrink-0"
                    title="Geri dön"
                  >
                    <ArrowLeft className="h-4 w-4" />
                  </button>
                )}
                <div className="min-w-0">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                    {step === 'choose'
                      ? 'Nasıl Teslim Etmek İstersin?'
                      : step === 'file'
                      ? 'Görsel / PDF Ekle'
                      : 'Telefondan Al (Karekod)'}
                  </span>
                  <h4 className="text-sm sm:text-base font-bold text-white truncate">{activeAssign.title}</h4>
                </div>
              </div>
              <button
                type="button"
                disabled={submitting}
                onClick={closeModal}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer shrink-0"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* İçerik */}
            <div className="p-5 overflow-y-auto space-y-4">
              {/* ADIM 1: SEÇİM EKRANI */}
              {step === 'choose' && (
                <div className="space-y-4">
                  <p className="text-xs text-slate-300 bg-slate-950/70 p-3 rounded-xl border border-slate-800">
                    {activeAssign.description}
                  </p>

                  <div className={`grid grid-cols-1 ${isDesktop ? 'sm:grid-cols-2' : ''} gap-3.5`}>
                    <button
                      type="button"
                      onClick={() => { setStep('file'); setErrorText(''); }}
                      className="group text-left p-5 rounded-2xl border-2 border-slate-700 hover:border-amber-400 bg-gradient-to-br from-slate-950 to-slate-900 hover:from-amber-500/10 hover:to-orange-500/10 transition-all space-y-3 cursor-pointer"
                    >
                      <div className="w-12 h-12 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center group-hover:scale-105 transition-transform">
                        <ImagePlus className="h-6 w-6 text-amber-400" />
                      </div>
                      <div>
                        <h5 className="text-base font-black text-white">Görsel / Dosya Ekle</h5>
                        <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                          Bu cihazdaki fotoğraf veya PDF dosyalarını seçip hemen öğretmenine gönder.
                        </p>
                      </div>
                      <span className="inline-block text-[11px] font-bold text-amber-400">Devam et →</span>
                    </button>

                    {/* Telefondan Al SADECE bilgisayardan girince görünür */}
                    {isDesktop && (
                      <button
                        type="button"
                        onClick={startQrFlow}
                        className="group text-left p-5 rounded-2xl border-2 border-slate-700 hover:border-emerald-400 bg-gradient-to-br from-slate-950 to-slate-900 hover:from-emerald-500/10 hover:to-teal-500/10 transition-all space-y-3 cursor-pointer"
                      >
                        <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center group-hover:scale-105 transition-transform">
                          <Smartphone className="h-6 w-6 text-emerald-400" />
                        </div>
                        <div>
                          <h5 className="text-base font-black text-white">Telefondan Al</h5>
                          <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                            Karekodu telefonunla okut; defterinin fotoğrafını veya PDF dosyanı direkt telefondan gönder!
                          </p>
                        </div>
                        <span className="inline-block text-[11px] font-bold text-emerald-400">Karekodu aç →</span>
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* ADIM 2A: GÖRSEL / DOSYA EKLE + YÖNERGELER */}
              {step === 'file' && (
                <form onSubmit={handleDirectSubmit} className="space-y-4">
                  {/* Adım Adım Yönergeler */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 bg-slate-950/70 p-3.5 rounded-2xl border border-slate-800">
                    <div className="flex items-start gap-2">
                      <span className="w-5 h-5 rounded-full bg-amber-500 text-slate-950 text-[11px] font-black flex items-center justify-center shrink-0">1</span>
                      <p className="text-[11px] text-slate-300">Ödevinin net fotoğraflarını veya PDF dosyasını seç.</p>
                    </div>
                    <div className="flex items-start gap-2">
                      <span className="w-5 h-5 rounded-full bg-amber-500 text-slate-950 text-[11px] font-black flex items-center justify-center shrink-0">2</span>
                      <p className="text-[11px] text-slate-300">Önizlemeden kontrol et, yanlış eklediğin varsa sil.</p>
                    </div>
                    <div className="flex items-start gap-2">
                      <span className="w-5 h-5 rounded-full bg-emerald-500 text-slate-950 text-[11px] font-black flex items-center justify-center shrink-0">3</span>
                      <p className="text-[11px] text-slate-300">İstersen not yazıp <strong>Ödevi Gönder</strong>'e bas.</p>
                    </div>
                  </div>

                  {/* Gizli inputlar */}
                  <input
                    ref={cameraInputRef}
                    type="file"
                    accept="image/*"
                    capture="environment"
                    className="hidden"
                    onChange={(e) => { addPickedFiles(e.target.files); e.target.value = ''; }}
                  />
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*,.pdf,application/pdf"
                    multiple
                    className="hidden"
                    onChange={(e) => { addPickedFiles(e.target.files); e.target.value = ''; }}
                  />

                  {/* Sürükle-Bırak Alanı */}
                  <div
                    onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
                    onDragLeave={() => setIsDragging(false)}
                    onDrop={(e) => { e.preventDefault(); setIsDragging(false); addPickedFiles(e.dataTransfer.files); }}
                    className={`rounded-2xl border-2 border-dashed p-5 text-center space-y-3 transition-all ${
                      isDragging ? 'border-emerald-400 bg-emerald-500/10' : 'border-slate-700 bg-slate-950/60'
                    }`}
                  >
                    <p className="text-xs font-semibold text-slate-200">
                      Fotoğraf veya PDF dosyalarını buraya sürükle ya da seç
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-2.5">
                      {!isDesktop && (
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={() => cameraInputRef.current?.click()}
                          className="inline-flex items-center gap-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold px-4 py-2 rounded-xl text-xs cursor-pointer"
                        >
                          <Camera className="h-4 w-4" />
                          Kamera ile Çek
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => fileInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 text-white border border-slate-600 font-bold px-4 py-2 rounded-xl text-xs cursor-pointer"
                      >
                        <ImagePlus className="h-4 w-4 text-emerald-400" />
                        Fotoğraf / PDF Seç
                      </button>
                    </div>
                  </div>

                  {/* Seçilen Dosya Önizlemeleri */}
                  {files.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-xs font-bold text-slate-300">Seçilen Dosyalar ({files.length})</p>
                      <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
                        {files.map((item, idx) => (
                          <div
                            key={`${item.file.name}-${idx}`}
                            className="relative aspect-square rounded-xl overflow-hidden border border-slate-700 bg-slate-950 flex items-center justify-center p-1.5"
                          >
                            {item.isPdf ? (
                              <div className="text-center space-y-1">
                                <FileText className="h-7 w-7 text-rose-400 mx-auto" />
                                <p className="text-[9px] text-slate-300 line-clamp-2 break-all">{item.file.name}</p>
                              </div>
                            ) : (
                              <img src={item.previewUrl!} alt={`Ödev ${idx + 1}`} className="w-full h-full object-cover rounded-lg" />
                            )}
                            {!submitting && (
                              <button
                                type="button"
                                onClick={() => removeFileAt(idx)}
                                className="absolute top-1.5 right-1.5 bg-slate-950/90 hover:bg-rose-600 text-white p-1 rounded-full border border-slate-600 cursor-pointer"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">
                      Öğretmene Notun <span className="text-slate-500 font-normal">(isteğe bağlı)</span>
                    </label>
                    <textarea
                      rows={2}
                      disabled={submitting}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Örn: Soruları tamamladım, 4. soruya tekrar bakmak isterim..."
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-400"
                    />
                  </div>

                  {errorText && (
                    <div className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/40 rounded-xl px-3 py-2.5">
                      {errorText}
                    </div>
                  )}

                  {statusText && (
                    <div className="flex items-center gap-2 text-xs text-emerald-300 bg-emerald-500/10 border border-emerald-500/40 rounded-xl px-3 py-2.5">
                      <Loader2 className="h-4 w-4 animate-spin shrink-0" />
                      <span>{statusText}</span>
                    </div>
                  )}

                  <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={closeModal}
                      className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-300 hover:bg-slate-800 cursor-pointer"
                    >
                      Vazgeç
                    </button>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="inline-flex items-center gap-2 bg-gradient-to-r from-emerald-500 to-teal-500 hover:brightness-110 disabled:opacity-50 text-slate-950 font-black px-5 py-2.5 rounded-xl text-xs cursor-pointer"
                    >
                      {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                      Ödevi Gönder
                    </button>
                  </div>
                </form>
              )}

              {/* ADIM 2B: TELEFONDAN AL (KAREKOD + YÖNERGELER) */}
              {step === 'qr' && (
                <div className="space-y-4">
                  {qrSynced ? (
                    <div className="py-10 text-center space-y-3 bg-emerald-500/10 border border-emerald-500/30 rounded-2xl">
                      <CheckCircle2 className="h-12 w-12 text-emerald-400 mx-auto" />
                      <h5 className="text-lg font-black text-white">Telefondan Alındı!</h5>
                      <p className="text-xs text-emerald-200">Ödevin öğretmeninin <strong>Özetler</strong> paneline iletildi.</p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-center">
                      {/* Karekod */}
                      <div className="bg-white p-4 rounded-2xl flex flex-col items-center justify-center gap-2 shadow-xl mx-auto">
                        {qrCreating ? (
                          <div className="w-[210px] h-[210px] flex flex-col items-center justify-center gap-2 text-slate-700">
                            <Loader2 className="h-8 w-8 animate-spin text-emerald-600" />
                            <span className="text-xs font-bold">Karekod hazırlanıyor...</span>
                          </div>
                        ) : qrUrl ? (
                          <img
                            src={`https://api.qrserver.com/v1/create-qr-code/?size=240x240&margin=8&data=${encodeURIComponent(qrUrl)}`}
                            alt="Telefondan ödev yükleme karekodu"
                            className="w-[210px] h-[210px] rounded-lg"
                          />
                        ) : (
                          <div className="w-[210px] h-[210px] flex items-center justify-center text-rose-600 text-xs text-center p-4">
                            Karekod oluşturulamadı.
                          </div>
                        )}
                        <span className="text-[10px] font-bold text-slate-600 inline-flex items-center gap-1">
                          <QrCode className="h-3.5 w-3.5" />
                          30 dakika geçerli
                        </span>
                      </div>

                      {/* Yönergeler */}
                      <div className="space-y-3">
                        <h5 className="text-sm font-black text-white">Telefondan nasıl gönderirim?</h5>
                        <div className="space-y-2.5 text-xs text-slate-300">
                          <div className="flex items-start gap-2.5 bg-slate-950/70 p-2.5 rounded-xl border border-slate-800">
                            <span className="w-6 h-6 rounded-full bg-emerald-500 text-slate-950 text-xs font-black flex items-center justify-center shrink-0">1</span>
                            <p>Telefonunun <strong>kamerasını</strong> aç ve yandaki karekoda tut.</p>
                          </div>
                          <div className="flex items-start gap-2.5 bg-slate-950/70 p-2.5 rounded-xl border border-slate-800">
                            <span className="w-6 h-6 rounded-full bg-emerald-500 text-slate-950 text-xs font-black flex items-center justify-center shrink-0">2</span>
                            <p>Açılan ekranda <strong>fotoğraf çek</strong>, galeriden seç veya <strong>PDF</strong> ekle.</p>
                          </div>
                          <div className="flex items-start gap-2.5 bg-slate-950/70 p-2.5 rounded-xl border border-slate-800">
                            <span className="w-6 h-6 rounded-full bg-emerald-500 text-slate-950 text-xs font-black flex items-center justify-center shrink-0">3</span>
                            <p><strong>Öğretmene Gönder</strong>'e bas; bu ekran otomatik güncellenecek ve ödevin öğretmenin <strong>Özetler</strong> kısmına düşecek!</p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 text-[11px] text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-xl px-3 py-2">
                          <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
                          <span>Telefondan gönderim bekleniyor...</span>
                        </div>
                      </div>
                    </div>
                  )}

                  {errorText && (
                    <div className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/40 rounded-xl px-3 py-2.5">
                      {errorText}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Fotoğraf Büyütme */}
      {lightboxUrl && (
        <div
          onClick={() => setLightboxUrl(null)}
          className="fixed inset-0 z-[60] bg-slate-950/90 backdrop-blur-sm flex items-center justify-center p-4 cursor-zoom-out"
        >
          <button
            type="button"
            onClick={() => setLightboxUrl(null)}
            className="absolute top-4 right-4 bg-slate-800 text-white p-2 rounded-full border border-slate-600 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
          <img src={lightboxUrl} alt="Büyük önizleme" className="max-w-full max-h-[88vh] rounded-xl border border-slate-700 shadow-2xl" />
        </div>
      )}
    </div>
  );
};
