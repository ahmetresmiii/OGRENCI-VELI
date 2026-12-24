import React, { useEffect, useRef, useState } from 'react';
import { doc, getDoc, updateDoc } from 'firebase/firestore';
import {
  Camera,
  CheckCircle2,
  FileText,
  ImagePlus,
  Loader2,
  Send,
  Trash2,
  AlertCircle,
} from 'lucide-react';
import { db } from './firebase';

interface MobileUploadSession {
  id: string;
  studentId: string;
  studentName: string;
  assignmentId: string;
  assignmentTitle: string;
  status: 'waiting' | 'uploaded';
  expiresAt?: number;
  files?: string[];
  notes?: string;
}

const uploadAnyToCloudinary = async (file: File): Promise<string> => {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('upload_preset', 'derslik');

  const res = await fetch('https://api.cloudinary.com/v1_1/vnpkeqxg/auto/upload', {
    method: 'POST',
    body: formData,
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err?.error?.message || `Yükleme hatası: ${res.status}`);
  }
  const data = await res.json();
  return data.secure_url;
};

interface MobileUploadPageProps {
  sessionId: string;
}

export const MobileUploadPage: React.FC<MobileUploadPageProps> = ({ sessionId }) => {
  const [session, setSession] = useState<MobileUploadSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorText, setErrorText] = useState('');
  const [files, setFiles] = useState<Array<{ file: File; previewUrl: string | null; isPdf: boolean }>>([]);
  const [notes, setNotes] = useState('');
  const [uploading, setUploading] = useState(false);
  const [progressText, setProgressText] = useState('');
  const [done, setDone] = useState(false);

  const cameraRef = useRef<HTMLInputElement | null>(null);
  const galleryRef = useRef<HTMLInputElement | null>(null);
  const pdfRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let active = true;
    const loadSession = async () => {
      try {
        const snap = await getDoc(doc(db, 'mobileUploads', sessionId));
        if (!active) return;
        if (!snap.exists()) {
          setErrorText('Bu karekod bağlantısı bulunamadı veya süresi dolmuş.');
          setLoading(false);
          return;
        }
        const data = snap.data() as MobileUploadSession;
        if (data.expiresAt && Date.now() > data.expiresAt) {
          setErrorText('Bu karekodun süresi doldu. Lütfen bilgisayar ekranından yeni karekod oluştur.');
          setLoading(false);
          return;
        }
        if (data.status === 'uploaded') {
          setSession(data);
          setDone(true);
          setLoading(false);
          return;
        }
        setSession(data);
      } catch {
        if (active) setErrorText('Bağlantı açılamadı. Lütfen internet bağlantını kontrol et.');
      } finally {
        if (active) setLoading(false);
      }
    };
    loadSession();
    return () => {
      active = false;
    };
  }, [sessionId]);

  const addFiles = (list: FileList | null) => {
    if (!list) return;
    const incoming = Array.from(list);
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
      setErrorText('Lütfen fotoğraf (JPG, PNG, HEIC) veya PDF dosyası seç.');
      return;
    }
    setErrorText('');
    setFiles((prev) => [...prev, ...mapped]);
  };

  const removeAt = (idx: number) => {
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

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session || uploading) return;
    if (files.length === 0 && !notes.trim()) {
      setErrorText('Göndermek için en az bir fotoğraf/PDF seç veya kısa bir not yaz.');
      return;
    }

    setUploading(true);
    setErrorText('');
    const uploadedUrls: string[] = [];

    try {
      for (let i = 0; i < files.length; i++) {
        setProgressText(`Dosya yükleniyor... (${i + 1}/${files.length})`);
        const url = await uploadAnyToCloudinary(files[i].file);
        uploadedUrls.push(url);
      }

      setProgressText('Öğretmene iletiliyor...');
      await updateDoc(doc(db, 'mobileUploads', sessionId), {
        status: 'uploaded',
        files: uploadedUrls,
        notes: notes.trim() || 'Telefondan gönderildi.',
        uploadedAt: new Date().toLocaleString('tr-TR'),
      });

      fetch('/api/notify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          event: '📱 Telefondan Ödev Dosyası Gönderdi',
          studentName: session.studentName,
          detail: `"${session.assignmentTitle}" (${uploadedUrls.length} dosya)`,
        }),
      }).catch(() => {});

      setDone(true);
    } catch (err: any) {
      setErrorText(err?.message || 'Dosyalar gönderilemedi. Lütfen tekrar dene.');
    } finally {
      setUploading(false);
      setProgressText('');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-950 via-purple-950/60 to-slate-950 text-white flex items-center justify-center p-6">
        <div className="text-center space-y-3">
          <Loader2 className="h-10 w-10 text-emerald-400 animate-spin mx-auto" />
          <p className="text-sm font-semibold text-slate-300">Ödev ekranı hazırlanıyor...</p>
        </div>
      </div>
    );
  }

  if (done) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-950 via-emerald-950/50 to-slate-950 text-white flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-slate-900/90 border border-emerald-500/40 rounded-3xl p-8 text-center space-y-4 shadow-2xl">
          <div className="w-16 h-16 rounded-full bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center mx-auto">
            <CheckCircle2 className="h-9 w-9 text-emerald-400" />
          </div>
          <h1 className="text-xl font-black text-white">Harika, Gönderildi!</h1>
          <p className="text-sm text-slate-300 leading-relaxed">
            <strong>{session?.assignmentTitle || 'Ödev'}</strong> için yüklediğin dosyalar öğretmenin <strong>Özetler</strong> paneline ulaştı.
          </p>
          <p className="text-xs text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 rounded-xl p-3">
            Bu sayfayı kapatıp bilgisayar ekranına dönebilirsin.
          </p>
        </div>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-950 via-rose-950/40 to-slate-950 text-white flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-slate-900/90 border border-rose-500/40 rounded-3xl p-7 text-center space-y-3 shadow-2xl">
          <AlertCircle className="h-10 w-10 text-rose-400 mx-auto" />
          <h1 className="text-lg font-bold text-white">Bağlantı Açılamadı</h1>
          <p className="text-xs text-slate-300">{errorText || 'Karekod geçersiz veya süresi dolmuş.'}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-indigo-950/50 to-slate-950 text-white p-4 sm:p-6 flex items-start justify-center">
      <div className="w-full max-w-md bg-slate-900/90 border border-slate-700/80 rounded-3xl overflow-hidden shadow-2xl backdrop-blur mt-2">
        {/* Başlık */}
        <div className="p-5 bg-gradient-to-r from-emerald-600/25 via-teal-600/20 to-amber-500/20 border-b border-slate-700/70 space-y-1">
          <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-300">
            DersLink • Telefondan Ödev Gönder
          </p>
          <h1 className="text-lg font-black text-white leading-snug">{session.assignmentTitle}</h1>
          <p className="text-xs text-slate-300">Öğrenci: <strong>{session.studentName}</strong></p>
        </div>

        <form onSubmit={handleSend} className="p-5 space-y-4">
          {/* Gizli inputlar */}
          <input
            ref={cameraRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={(e) => { addFiles(e.target.files); e.target.value = ''; }}
          />
          <input
            ref={galleryRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={(e) => { addFiles(e.target.files); e.target.value = ''; }}
          />
          <input
            ref={pdfRef}
            type="file"
            accept=".pdf,application/pdf,image/*"
            multiple
            className="hidden"
            onChange={(e) => { addFiles(e.target.files); e.target.value = ''; }}
          />

          {/* 3 Büyük Seçim Butonu */}
          <div className="grid grid-cols-1 gap-2.5">
            <button
              type="button"
              disabled={uploading}
              onClick={() => cameraRef.current?.click()}
              className="w-full flex items-center justify-center gap-2.5 bg-gradient-to-r from-amber-500 to-orange-500 hover:brightness-110 disabled:opacity-50 text-slate-950 font-black py-3.5 rounded-2xl text-sm shadow-lg cursor-pointer"
            >
              <Camera className="h-5 w-5" />
              Kamera ile Fotoğraf Çek
            </button>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={uploading}
                onClick={() => galleryRef.current?.click()}
                className="flex items-center justify-center gap-2 bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-white border border-slate-600 font-bold py-3 rounded-2xl text-xs cursor-pointer"
              >
                <ImagePlus className="h-4 w-4 text-emerald-400" />
                Galeriden Seç
              </button>
              <button
                type="button"
                disabled={uploading}
                onClick={() => pdfRef.current?.click()}
                className="flex items-center justify-center gap-2 bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-white border border-slate-600 font-bold py-3 rounded-2xl text-xs cursor-pointer"
              >
                <FileText className="h-4 w-4 text-sky-400" />
                PDF / Dosya Seç
              </button>
            </div>
          </div>

          {/* Önizleme Listesi */}
          {files.length > 0 && (
            <div className="space-y-2 pt-1">
              <p className="text-xs font-bold text-slate-300">Seçilen Dosyalar ({files.length})</p>
              <div className="grid grid-cols-3 gap-2">
                {files.map((item, idx) => (
                  <div
                    key={`${item.file.name}-${idx}`}
                    className="relative aspect-square rounded-xl overflow-hidden border border-slate-700 bg-slate-950 flex flex-col items-center justify-center p-1.5"
                  >
                    {item.isPdf ? (
                      <div className="text-center space-y-1">
                        <FileText className="h-7 w-7 text-rose-400 mx-auto" />
                        <p className="text-[9px] text-slate-300 font-semibold line-clamp-2 break-all">
                          {item.file.name}
                        </p>
                      </div>
                    ) : (
                      <img src={item.previewUrl!} alt={`Ödev ${idx + 1}`} className="w-full h-full object-cover rounded-lg" />
                    )}
                    {!uploading && (
                      <button
                        type="button"
                        onClick={() => removeAt(idx)}
                        className="absolute top-1 right-1 bg-slate-950/90 text-white p-1 rounded-full border border-slate-600 cursor-pointer"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Not */}
          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1">
              Öğretmene Not <span className="text-slate-500 font-normal">(isteğe bağlı)</span>
            </label>
            <textarea
              rows={2}
              disabled={uploading}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="İstersen kısa bir not bırakabilirsin..."
              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-400"
            />
          </div>

          {errorText && (
            <div className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/40 rounded-xl px-3 py-2.5">
              {errorText}
            </div>
          )}

          {progressText && (
            <div className="flex items-center gap-2 text-xs text-emerald-300 bg-emerald-500/10 border border-emerald-500/40 rounded-xl px-3 py-2.5">
              <Loader2 className="h-4 w-4 animate-spin shrink-0" />
              <span>{progressText}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={uploading}
            className="w-full flex items-center justify-center gap-2 bg-gradient-to-r from-emerald-500 to-teal-500 hover:brightness-110 disabled:opacity-50 text-slate-950 font-black py-3.5 rounded-2xl text-sm shadow-lg shadow-emerald-500/20 cursor-pointer"
          >
            {uploading ? (
              <>
                <Loader2 className="h-5 w-5 animate-spin" />
                Gönderiliyor...
              </>
            ) : (
              <>
                <Send className="h-5 w-5" />
                Öğretmene Gönder
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
};
