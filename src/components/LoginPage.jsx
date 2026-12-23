import React, { useEffect, useRef, useState } from "react";

function createBird(width, height, seededX) {
  const layer = Math.random();
  return {
    x: seededX ?? Math.random() * width,
    y: height * (0.14 + Math.random() * 0.62),
    vx: (0.75 + Math.random() * 1.15) * (0.65 + layer * 0.7),
    vy: (Math.random() - 0.5) * 0.35,
    scale: 0.48 + layer * 0.72,
    phase: Math.random() * Math.PI * 2,
    flapSpeed: 0.14 + Math.random() * 0.08,
    alpha: 0.25 + layer * 0.55,
    boost: 0,
  };
}

export default function LoginPage({ onLogin, loading, errorMessage }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError] = useState("");
  const [launching, setLaunching] = useState(false);
  const [birdCount, setBirdCount] = useState(0);

  const canvasRef = useRef(null);
  const pointerRef = useRef({ x: -999, y: -999, active: false });
  const birdsRef = useRef([]);
  const launchBoostRef = useRef(0);
  const shakeRef = useRef(false);

  const activeError = localError || errorMessage;

  useEffect(() => {
    if (!activeError) return;
    shakeRef.current = true;
    const t = setTimeout(() => {
      shakeRef.current = false;
    }, 450);
    return () => clearTimeout(t);
  }, [activeError]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    let rafId = 0;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = window.innerWidth;
      const h = window.innerHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      if (birdsRef.current.length === 0) {
        const initialCount = w < 640 ? 11 : 18;
        birdsRef.current = Array.from({ length: initialCount }, () =>
          createBird(w, h)
        );
        setBirdCount(initialCount);
      }
    };

    resize();
    window.addEventListener("resize", resize);

    const drawPigeon = (b) => {
      ctx.save();
      ctx.translate(b.x, b.y);
      const angle = Math.atan2(b.vy, b.vx) * 0.45;
      ctx.rotate(angle);
      ctx.scale(b.scale, b.scale);

      const wingLift = Math.sin(b.phase) * 11;
      const tailSpread = Math.cos(b.phase * 0.5) * 2;

      // Jejak angin halus saat lepas landas
      if (b.boost > 0.25 || launchBoostRef.current > 0.2) {
        ctx.strokeStyle = `rgba(125, 211, 252, ${Math.min(0.45, b.alpha * 0.6)})`;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(-14, 1);
        ctx.lineTo(-34 - b.boost * 14, 3);
        ctx.stroke();
      }

      // Ekor
      ctx.fillStyle = `rgba(148, 163, 184, ${b.alpha * 0.85})`;
      ctx.beginPath();
      ctx.moveTo(-11, 0);
      ctx.lineTo(-22, -3.5 - tailSpread * 0.3);
      ctx.lineTo(-20, 3.5 + tailSpread * 0.3);
      ctx.closePath();
      ctx.fill();

      // Badan merpati pos
      ctx.fillStyle = `rgba(226, 232, 240, ${b.alpha})`;
      ctx.beginPath();
      ctx.ellipse(0, 0, 13, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Kepala
      ctx.beginPath();
      ctx.arc(12, -2.5, 4.3, 0, Math.PI * 2);
      ctx.fill();

      // Paruh
      ctx.fillStyle = `rgba(251, 191, 36, ${Math.min(1, b.alpha + 0.2)})`;
      ctx.beginPath();
      ctx.moveTo(16, -3.2);
      ctx.lineTo(20.5, -1.8);
      ctx.lineTo(16, -0.6);
      ctx.closePath();
      ctx.fill();

      // Sayap mengepak
      ctx.fillStyle = `rgba(248, 250, 252, ${Math.min(1, b.alpha + 0.15)})`;
      ctx.beginPath();
      ctx.moveTo(-5, -1);
      ctx.quadraticCurveTo(2, -16 + wingLift, 11, -2);
      ctx.quadraticCurveTo(3, wingLift * 0.55 + 4, -5, -1);
      ctx.fill();

      ctx.restore();
    };

    const render = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      ctx.clearRect(0, 0, w, h);

      // Garis radar/kompas tipis di latar belakang
      ctx.save();
      ctx.strokeStyle = "rgba(56, 189, 248, 0.06)";
      ctx.lineWidth = 1;
      for (let r = 120; r <= Math.max(w, h) * 0.7; r += 140) {
        ctx.beginPath();
        ctx.arc(w * 0.5, h * 0.5, r, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();

      const boostDecay = launchBoostRef.current > 0 ? 0.02 : 0;
      launchBoostRef.current = Math.max(0, launchBoostRef.current - boostDecay);

      for (const b of birdsRef.current) {
        b.phase += b.flapSpeed + b.boost * 0.16 + launchBoostRef.current * 0.22;

        // Respons lembut terhadap kursor / sentuhan
        if (pointerRef.current.active) {
          const dx = b.x - pointerRef.current.x;
          const dy = b.y - pointerRef.current.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 135 && dist > 1) {
            const force = ((135 - dist) / 135) * 0.22;
            b.vx += (dx / dist) * force;
            b.vy += (dy / dist) * force;
            b.boost = Math.min(2.6, b.boost + 0.08);
          }
        }

        const targetVx =
          (0.85 + b.scale * 0.9) * (1 + launchBoostRef.current * 3.8);
        b.vx += (targetVx - b.vx) * 0.025;
        b.vy +=
          (Math.sin(b.phase * 0.25) * 0.25 -
            launchBoostRef.current * 0.85 -
            b.vy) *
          0.03;
        b.boost = Math.max(0, b.boost - 0.025);

        b.x += b.vx + b.boost * 1.4;
        b.y += b.vy;

        if (b.x > w + 70) {
          b.x = -50;
          b.y = h * (0.14 + Math.random() * 0.62);
        }
        if (b.y < 36) b.vy += 0.15;
        if (b.y > h - 36) b.vy -= 0.15;

        drawPigeon(b);
      }

      rafId = requestAnimationFrame(render);
    };

    render();

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
    };
  }, []);

  const handleSkyPointerMove = (e) => {
    pointerRef.current = { x: e.clientX, y: e.clientY, active: true };
  };

  const handleSkyPointerLeave = () => {
    pointerRef.current.active = false;
  };

  const handleSkyClick = (e) => {
    if (e.target.closest(".loft-login-card")) return;
    const w = window.innerWidth;
    const h = window.innerHeight;
    const burst = Array.from({ length: 4 }, (_, i) => ({
      ...createBird(w, h, e.clientX - i * 16),
      y: e.clientY + (i - 1.5) * 18,
      boost: 2.2,
      alpha: 0.92,
    }));
    birdsRef.current = [...birdsRef.current.slice(-28), ...burst];
    setBirdCount(birdsRef.current.length);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!username.trim() || !password) {
      setLocalError("Isi username dan password terlebih dahulu.");
      return;
    }
    setLocalError("");
    const ok = await onLogin(username.trim(), password);
    if (ok !== false) {
      launchBoostRef.current = 1.4;
      setLaunching(true);
    }
  };

  return (
    <div
      className={`loft-login-screen ${launching ? "is-launching" : ""}`}
      onPointerMove={handleSkyPointerMove}
      onPointerLeave={handleSkyPointerLeave}
      onClick={handleSkyClick}
    >
      <canvas ref={canvasRef} className="loft-sky-canvas" aria-hidden="true" />

      <div className="loft-sky-glow" aria-hidden="true" />

      <div className="loft-sky-hint">
        <span>🕊️ Klik langit untuk melepas kawanan</span>
        <span>•</span>
        <span>{birdCount} burung aktif</span>
      </div>

      <form
        className={`loft-login-card ${shakeRef.current ? "is-shake" : ""}`}
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="loft-brand">
          <div className="loft-brand-icon" aria-hidden="true">
            🕊️
          </div>
          <div>
            <span className="loft-eyebrow">Yogyakarta • Home Loft</span>
            <h1>OurLoft Tracker</h1>
          </div>
        </div>

        <p className="loft-subtitle">
          Masuk dengan akun kandang untuk membuka koloni, silsilah, dan log
          lepasan.
        </p>

        <div className="loft-field">
          <label htmlFor="loft-username">Username</label>
          <input
            id="loft-username"
            type="text"
            placeholder="Masukkan username loft"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            autoComplete="username"
            autoFocus
            required
          />
        </div>

        <div className="loft-field">
          <label htmlFor="loft-password">Password</label>
          <div className="loft-password-wrap">
            <input
              id="loft-password"
              type={showPassword ? "text" : "password"}
              placeholder="Masukkan password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              required
            />
            <button
              type="button"
              className="loft-eye-btn"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={
                showPassword ? "Sembunyikan password" : "Lihat password"
              }
            >
              {showPassword ? "Tutup" : "Lihat"}
            </button>
          </div>
        </div>

        {activeError && (
          <div className="loft-error" role="alert">
            {activeError}
          </div>
        )}

        <button
          type="submit"
          className="loft-submit-btn"
          disabled={loading || launching}
        >
          {launching
            ? "Melepas ke Loft..."
            : loading
              ? "Memeriksa Kredensial..."
              : "Masuk & Lepas"}
        </button>
      </form>
    </div>
  );
}