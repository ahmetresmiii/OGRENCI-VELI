import React, { useEffect, useRef } from 'react';

const TURKISH_GLYPHS = ['A', 'B', 'Ç', 'Ğ', 'İ', 'Ö', 'Ş', 'Ü', '?', '!', '«»', '★'];

/**
 * 1) Arka plan: canlı gradyan dalgaları + fareyi takip eden spotlight + hafif Türkçe harf ağı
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

    // Hafif Türkçe harf & parçacık ağı (düşük parçacık sayısı + DPR sınırı)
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

        // Fare yaklaşınca yumuşakça uzaklaş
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

      // Yakın parçacıkları ince çizgilerle bağla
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

      // Türkçe harfleri çiz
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

      {/* Canlı yavaş akan arka plan gradyan dalgaları (GPU transform) */}
      <div className="dl-blob-a absolute -top-24 -left-24 w-[420px] h-[420px] rounded-full bg-purple-600/20 blur-3xl" />
      <div className="dl-blob-b absolute top-1/3 -right-24 w-[380px] h-[380px] rounded-full bg-emerald-500/15 blur-3xl" />
      <div className="dl-blob-c absolute -bottom-24 left-1/3 w-[400px] h-[400px] rounded-full bg-amber-500/15 blur-3xl" />

      {/* Türkçe harf/parçacık ağı */}
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />

      {/* Fareyi takip eden yumuşak spotlight ışığı */}
      <div
        ref={spotlightRef}
        className="hidden md:block absolute inset-0 transition-opacity duration-500"
        style={{
          opacity: 0,
          background:
            'radial-gradient(420px circle at var(--mx, 50%) var(--my, 50%), rgba(168,85,247,0.16), rgba(16,185,129,0.08) 38%, rgba(245,158,11,0.04) 60%, transparent 75%)',
        }}
      />
    </div>
  );
};

/**
 * 2) Gözleri fareyi takip eden, şifreye tıklayınca gözlerini kapatan minik baykuş maskot
 */
export const OwlMascot: React.FC<{ coverEyes: boolean }> = ({ coverEyes }) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const leftPupilRef = useRef<SVGCircleElement | null>(null);
  const rightPupilRef = useRef<SVGCircleElement | null>(null);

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
        const svg = svgRef.current;
        if (!svg) return;
        const rect = svg.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const angle = Math.atan2(my - cy, mx - cx);
        const dist = Math.min(3.6, Math.hypot(mx - cx, my - cy) / 55);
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
    <svg
      ref={svgRef}
      viewBox="0 0 120 96"
      className="w-24 h-20 mx-auto drop-shadow-lg select-none"
      aria-hidden="true"
    >
      {/* Kulaklar */}
      <polygon points="28,28 36,8 50,24" fill="#334155" />
      <polygon points="92,28 84,8 70,24" fill="#334155" />
      {/* Gövde / Kafa */}
      <ellipse cx="60" cy="54" rx="40" ry="34" fill="#1e293b" stroke="#475569" strokeWidth="2.5" />
      <ellipse cx="60" cy="68" rx="22" ry="16" fill="#0f172a" opacity="0.6" />
      {/* Göz akları */}
      <circle cx="44" cy="48" r="13" fill="#f8fafc" />
      <circle cx="76" cy="48" r="13" fill="#f8fafc" />
      {/* Hareketli göz bebekleri */}
      <circle ref={leftPupilRef} cx="44" cy="48" r="6" fill="#0f172a" />
      <circle ref={rightPupilRef} cx="76" cy="48" r="6" fill="#0f172a" />
      {/* Gaga */}
      <polygon points="54,58 66,58 60,67" fill="#f59e0b" />
      {/* Kanatlar (Şifreye tıklayınca gözleri kapatır) */}
      <g
        style={{
          transform: coverEyes ? 'translate(14px, -20px) rotate(-18deg)' : 'translate(0px, 0px) rotate(0deg)',
          transformOrigin: '24px 66px',
          transition: 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        <ellipse cx="22" cy="66" rx="13" ry="18" fill="#334155" stroke="#64748b" strokeWidth="2" />
      </g>
      <g
        style={{
          transform: coverEyes ? 'translate(-14px, -20px) rotate(18deg)' : 'translate(0px, 0px) rotate(0deg)',
          transformOrigin: '96px 66px',
          transition: 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        <ellipse cx="98" cy="66" rx="13" ry="18" fill="#334155" stroke="#64748b" strokeWidth="2" />
      </g>
    </svg>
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
    const rx = (0.5 - py) * 7; // Hafif ve zarif eğilme
    const ry = (px - 0.5) * 7;

    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(() => {
      el.style.transform = `perspective(1000px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
      if (glareRef.current) {
        glareRef.current.style.opacity = '1';
        glareRef.current.style.background = `radial-gradient(280px circle at ${(px * 100).toFixed(1)}% ${(py * 100).toFixed(1)}%, rgba(255,255,255,0.12), transparent 65%)`;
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
