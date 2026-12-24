import React, { useEffect, useRef } from 'react';
import maskotImg from './maskot.png';

const TURKISH_GLYPHS = ['A', 'B', 'Ç', 'Ğ', 'İ', 'Ö', 'Ş', 'Ü', '?', '!', '«»', '★'];

/**
 * 1) Arka plan: canlı gradyan dalgaları + küçük yumuşak spotlight + hafif Türkçe harf ağı
 * React re-render yapmadan requestAnimationFrame ve GPU transform kullanır; siteyi kasmaz.
 */
export const LoginBackdrop: React.FC = () => {
  const spotlightRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const isTouch = window.matchMedia?.('(pointer: coarse)').matches;
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduceMotion) return;

    const mouse = { x: -9999, y: -9999, active: false };
    let rafSpot = 0;

    const handleMove = (e: MouseEvent) => {
      mouse.x = e.clientX;
      mouse.y = e.clientY;
      mouse.active = true;
      if (!rafSpot && spotlightRef.current && !isTouch) {
        rafSpot = requestAnimationFrame(() => {
          if (spotlightRef.current) {
            spotlightRef.current.style.setProperty('--mx', `${mouse.x}px`);
            spotlightRef.current.style.setProperty('--my', `${mouse.y}px`);
            spotlightRef.current.style.opacity = '1';
          }
          rafSpot = 0;
        });
      }
    };

    const handleLeave = () => {
      mouse.active = false;
      if (spotlightRef.current) spotlightRef.current.style.opacity = '0';
    };

    window.addEventListener('mousemove', handleMove, { passive: true });
    document.addEventListener('mouseleave', handleLeave);

    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    let rafCanvas = 0;
    let paused = false;

    const resize = () => {
      if (!canvas || !ctx) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.floor(window.innerWidth * dpr);
      canvas.height = Math.floor(window.innerHeight * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize, { passive: true });

    const count = isTouch ? 12 : 24;
    const particles = Array.from({ length: count }, (_, i) => ({
      x: Math.random() * window.innerWidth,
      y: Math.random() * window.innerHeight,
      vx: (Math.random() - 0.5) * 0.35,
      vy: (Math.random() - 0.5) * 0.35,
      glyph: TURKISH_GLYPHS[i % TURKISH_GLYPHS.length],
      size: 11 + (i % 5) * 2,
      alpha: 0.14 + (i % 4) * 0.04,
    }));

    const onVis = () => {
      paused = document.hidden;
      if (!paused && !rafCanvas) rafCanvas = requestAnimationFrame(tick);
    };
    document.addEventListener('visibilitychange', onVis);

    const tick = () => {
      rafCanvas = 0;
      if (paused || !canvas || !ctx) return;
      const w = window.innerWidth;
      const h = window.innerHeight;
      ctx.clearRect(0, 0, w, h);

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;

        if (p.x < -20) p.x = w + 20;
        if (p.x > w + 20) p.x = -20;
        if (p.y < -20) p.y = h + 20;
        if (p.y > h + 20) p.y = -20;

        if (mouse.active && !isTouch) {
          const dx = p.x - mouse.x;
          const dy = p.y - mouse.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 130 && dist > 1) {
            const push = ((130 - dist) / 130) * 1.1;
            p.x += (dx / dist) * push;
            p.y += (dy / dist) * push;
          }
        }
      }

      ctx.lineWidth = 0.7;
      for (let i = 0; i < particles.length; i++) {
        for (let j = i + 1; j < particles.length; j++) {
          const a = particles[i];
          const b = particles[j];
          const d = Math.hypot(a.x - b.x, a.y - b.y);
          if (d < 135) {
            const lineAlpha = (1 - d / 135) * 0.12;
            ctx.strokeStyle = `rgba(196, 181, 253, ${lineAlpha})`;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }
      }

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        ctx.font = `700 ${p.size}px system-ui, -apple-system, sans-serif`;
        ctx.fillStyle = `rgba(226, 232, 240, ${p.alpha})`;
        ctx.fillText(p.glyph, p.x, p.y);
      }

      rafCanvas = requestAnimationFrame(tick);
    };
    rafCanvas = requestAnimationFrame(tick);

    return () => {
      window.removeEventListener('mousemove', handleMove);
      document.removeEventListener('mouseleave', handleLeave);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVis);
      if (rafSpot) cancelAnimationFrame(rafSpot);
      if (rafCanvas) cancelAnimationFrame(rafCanvas);
    };
  }, []);

  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden z-0">
      <style>{`
        @keyframes derslikeBlobA {
          0%, 100% { transform: translate3d(0, 0, 0) scale(1); }
          50% { transform: translate3d(40px, -30px, 0) scale(1.08); }
        }
        @keyframes derslikeBlobB {
          0%, 100% { transform: translate3d(0, 0, 0) scale(1); }
          50% { transform: translate3d(-35px, 28px, 0) scale(1.1); }
        }
        @keyframes derslikeBlobC {
          0%, 100% { transform: translate3d(0, 0, 0) scale(1); }
          50% { transform: translate3d(25px, 25px, 0) scale(0.95); }
        }
        .dl-blob-a { animation: derslikeBlobA 14s ease-in-out infinite; will-change: transform; }
        .dl-blob-b { animation: derslikeBlobB 18s ease-in-out infinite; will-change: transform; }
        .dl-blob-c { animation: derslikeBlobC 16s ease-in-out infinite; will-change: transform; }
        @keyframes dlShimmer {
          0% { transform: translateX(-120%) skewX(-18deg); }
          100% { transform: translateX(240%) skewX(-18deg); }
        }
        .dl-btn-shimmer {
          position: relative;
          overflow: hidden;
        }
        .dl-btn-shimmer::after {
          content: '';
          position: absolute;
          inset: 0;
          width: 45%;
          background: linear-gradient(90deg, transparent, rgba(255,255,255,0.28), transparent);
          transform: translateX(-120%) skewX(-18deg);
          pointer-events: none;
        }
        .dl-btn-shimmer:hover::after {
          animation: dlShimmer 0.85s ease forwards;
        }
      `}</style>

      <div className="dl-blob-a absolute -top-24 -left-24 w-[420px] h-[420px] rounded-full bg-purple-600/20 blur-3xl" />
      <div className="dl-blob-b absolute top-1/3 -right-24 w-[380px] h-[380px] rounded-full bg-emerald-500/15 blur-3xl" />
      <div className="dl-blob-c absolute -bottom-24 left-1/3 w-[400px] h-[400px] rounded-full bg-amber-500/15 blur-3xl" />

      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />

      {/* Küçültülmüş, zarif fare spotlight ışığı (190px) */}
      <div
        ref={spotlightRef}
        className="hidden md:block absolute inset-0 transition-opacity duration-300"
        style={{
          opacity: 0,
          background:
            'radial-gradient(190px circle at var(--mx, 50%) var(--my, 50%), rgba(168,85,247,0.14), rgba(16,185,129,0.06) 45%, transparent 75%)',
        }}
      />
    </div>
  );
};

/**
 * 2) Kullanıcının yüklediği Kitap Maskot (şeffaf PNG) —
 * Göz bebekleri fare imlecini takip eder; şifre alanına tıklayınca göz kapakları kapanır.
 */
export const OwlMascot: React.FC<{ coverEyes: boolean }> = ({ coverEyes }) => {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const leftPupilRef = useRef<SVGGElement | null>(null);
  const rightPupilRef = useRef<SVGGElement | null>(null);

  useEffect(() => {
    const isTouch = window.matchMedia?.('(pointer: coarse)').matches;
    if (isTouch) return;

    let raf = 0;
    let mx = 0;
    let my = 0;

    const onMove = (e: MouseEvent) => {
      mx = e.clientX;
      my = e.clientY;
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const el = wrapRef.current;
        if (!el) return;
        const rect = el.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height * 0.4;
        const angle = Math.atan2(my - cy, mx - cx);
        const dist = Math.min(1.3, Math.hypot(mx - cx, my - cy) / 95);
        const ox = Math.cos(angle) * dist;
        const oy = Math.sin(angle) * dist;
        leftPupilRef.current?.setAttribute('transform', `translate(${ox.toFixed(2)}, ${oy.toFixed(2)})`);
        rightPupilRef.current?.setAttribute('transform', `translate(${ox.toFixed(2)}, ${oy.toFixed(2)})`);
      });
    };

    window.addEventListener('mousemove', onMove, { passive: true });
    return () => {
      window.removeEventListener('mousemove', onMove);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <div
      ref={wrapRef}
      className="relative w-32 h-32 mx-auto select-none drop-shadow-xl"
      aria-hidden="true"
    >
      <img
        src={maskotImg}
        alt="DersLink maskotu"
        className="w-full h-full object-contain pointer-events-none"
        draggable={false}
      />

      {/* Gözlük camlarının içine birebir hizalanmış canlı göz bebekleri ve göz kapakları */}
      <svg
        viewBox="0 0 100 100"
        className="absolute inset-0 w-full h-full pointer-events-none"
      >
        <defs>
          <clipPath id="dl-left-eye">
            <ellipse cx="41.85" cy="38.92" rx="3.7" ry="4.4" />
          </clipPath>
          <clipPath id="dl-right-eye">
            <ellipse cx="56.98" cy="39.72" rx="3.8" ry="4.2" />
          </clipPath>
        </defs>

        {/* SOL GÖZ */}
        <g clipPath="url(#dl-left-eye)">
          <ellipse cx="41.85" cy="38.92" rx="4.2" ry="4.8" fill="#f8fafc" />
          <g ref={leftPupilRef}>
            <ellipse cx="41.85" cy="38.92" rx="1.95" ry="2.2" fill="#0f172a" />
            <circle cx="41.15" cy="38.1" r="0.65" fill="#ffffff" />
          </g>
          {/* Göz kapağı (şifre yazarken aşağı kapanır) */}
          <rect
            x="37.5"
            y="34.0"
            width="8.8"
            height="9.8"
            fill="#2b5684"
            style={{
              transformOrigin: '41.85px 34.0px',
              transform: coverEyes ? 'scaleY(1)' : 'scaleY(0)',
              transition: 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)',
            }}
          />
          {coverEyes && (
            <path
              d="M 39.2 39.6 Q 41.85 41.8 44.5 39.6"
              fill="none"
              stroke="#0f172a"
              strokeWidth="0.9"
              strokeLinecap="round"
            />
          )}
        </g>

        {/* SAĞ GÖZ */}
        <g clipPath="url(#dl-right-eye)">
          <ellipse cx="56.98" cy="39.72" rx="4.3" ry="4.7" fill="#f8fafc" />
          <g ref={rightPupilRef}>
            <ellipse cx="56.98" cy="39.72" rx="2.0" ry="2.2" fill="#0f172a" />
            <circle cx="56.28" cy="38.9" r="0.65" fill="#ffffff" />
          </g>
          <rect
            x="52.6"
            y="34.9"
            width="8.8"
            height="9.6"
            fill="#2b5684"
            style={{
              transformOrigin: '56.98px 34.9px',
              transform: coverEyes ? 'scaleY(1)' : 'scaleY(0)',
              transition: 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)',
            }}
          />
          {coverEyes && (
            <path
              d="M 54.3 40.3 Q 56.98 42.5 59.6 40.3"
              fill="none"
              stroke="#0f172a"
              strokeWidth="0.9"
              strokeLinecap="round"
            />
          )}
        </g>
      </svg>
    </div>
  );
};

/**
 * 3) 3D Eğilen cam giriş kartı + kenar parlaması
 */
export const TiltCard: React.FC<{ children: React.ReactNode; className?: string }> = ({
  children,
  className = '',
}) => {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const glareRef = useRef<HTMLDivElement | null>(null);
  const rafRef = useRef(0);

  const onMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const isTouch = window.matchMedia?.('(pointer: coarse)').matches;
    if (isTouch) return;
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    const rx = (0.5 - py) * 7;
    const ry = (px - 0.5) * 7;

    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(() => {
      el.style.transform = `perspective(1000px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
      if (glareRef.current) {
        glareRef.current.style.opacity = '1';
        glareRef.current.style.background = `radial-gradient(260px circle at ${(px * 100).toFixed(1)}% ${(py * 100).toFixed(1)}%, rgba(255,255,255,0.11), transparent 65%)`;
      }
    });
  };

  const onLeave = () => {
    const el = cardRef.current;
    if (el) el.style.transform = 'perspective(1000px) rotateX(0deg) rotateY(0deg)';
    if (glareRef.current) glareRef.current.style.opacity = '0';
  };

  return (
    <div
      ref={cardRef}
      onMouseMove={onMove}
      onMouseLeave={onLeave}
      className={`relative transition-transform duration-200 ease-out will-change-transform ${className}`}
    >
      <div
        ref={glareRef}
        className="pointer-events-none absolute inset-0 rounded-3xl transition-opacity duration-300 z-10"
        style={{ opacity: 0 }}
      />
      {children}
    </div>
  );
};

/**
 * 4) Mıknatıslı & ışık şeritli buton
 */
export const MagneticButton: React.FC<React.ButtonHTMLAttributes<HTMLButtonElement>> = ({
  children,
  className = '',
  onMouseMove,
  onMouseLeave,
  ...rest
}) => {
  const ref = useRef<HTMLButtonElement | null>(null);

  const handleMove = (e: React.MouseEvent<HTMLButtonElement>) => {
    const isTouch = window.matchMedia?.('(pointer: coarse)').matches;
    if (!isTouch && ref.current) {
      const rect = ref.current.getBoundingClientRect();
      const dx = (e.clientX - (rect.left + rect.width / 2)) * 0.12;
      const dy = (e.clientY - (rect.top + rect.height / 2)) * 0.18;
      ref.current.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
    }
    onMouseMove?.(e);
  };

  const handleLeave = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (ref.current) ref.current.style.transform = 'translate3d(0, 0, 0)';
    onMouseLeave?.(e);
  };

  return (
    <button
      ref={ref}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      className={`dl-btn-shimmer transition-transform duration-200 ease-out ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
};
