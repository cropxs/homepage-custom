import { useContext, useEffect, useRef } from "react";
import { EditorContext } from "utils/contexts/editor";
import { SettingsContext } from "utils/contexts/settings";

import { BUBBLE_PALETTE_MAP, DEFAULT_APPEARANCE, normalizeAppearance } from "utils/appearance";

function createParticle(width, height, config, initial = false) {
  const palette = BUBBLE_PALETTE_MAP[config.bubble_palette] || BUBBLE_PALETTE_MAP.pastel;
  const maxSize = Math.max(15, config.bubble_size || 75);
  return {
    x: Math.random() * width,
    y: initial ? Math.random() * height : height + maxSize * 2,
    colorIndex: Math.floor(Math.random() * palette.length),
    sizeRatio: Math.random() * 0.92 + 0.08,
    speedFactor: Math.random() + 0.35,
    angle: Math.random() * Math.PI * 2,
    swingSpeed: Math.random() * 0.02 + 0.01,
    swingWidth: Math.random() * 0.5,
    life: Math.random() * Math.PI * 2,
    breathSpeed: Math.random() * 0.02 + 0.01,
    opacityFactor: Math.random() * 0.75 + 0.25,
  };
}

export default function BokehCanvas({ initialCustom = null }) {
  const { editMode, appearanceDraft } = useContext(EditorContext) || {};
  const { settings } = useContext(SettingsContext) || {};

  const activeConfig = normalizeAppearance(
    editMode ? appearanceDraft : (settings?.custom ?? initialCustom ?? DEFAULT_APPEARANCE),
  );

  const canvasRef = useRef(null);
  const configRef = useRef(activeConfig);

  useEffect(() => {
    configRef.current = activeConfig;
  }, [activeConfig]);

  const enabled = activeConfig.bubble_enabled !== false && activeConfig.bubble_count > 0;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    // Remove any legacy duplicate bokeh canvas injected by external custom.js
    document.querySelectorAll("canvas#bokeh-canvas").forEach((el) => {
      if (el !== canvas) {
        el.remove();
      }
    });

    const ctx = canvas.getContext("2d");
    if (!ctx) return undefined;

    if (!enabled) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      return undefined;
    }

    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const handleResize = () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };
    window.addEventListener("resize", handleResize);

    const particles = [];
    let isInitialLoad = true;
    let rafId = 0;

    const animate = () => {
      const cfg = configRef.current;
      const density = Math.max(0, Math.min(120, Math.round(cfg.bubble_count ?? 50)));
      const speed = Math.max(0.05, Number(cfg.bubble_speed ?? 0.3));
      const maxSize = Math.max(15, Number(cfg.bubble_size ?? 75));
      const baseOpacity = Math.max(0.05, Math.min(1, Number(cfg.bubble_opacity ?? 0.5)));
      const palette = BUBBLE_PALETTE_MAP[cfg.bubble_palette] || BUBBLE_PALETTE_MAP.pastel;

      ctx.clearRect(0, 0, width, height);

      while (particles.length < density) {
        particles.push(createParticle(width, height, cfg, isInitialLoad));
      }
      isInitialLoad = false;
      while (particles.length > density) {
        particles.pop();
      }

      for (let i = 0; i < particles.length; i += 1) {
        const p = particles[i];
        const radius = p.sizeRatio * maxSize + 4;
        const speedY = -(p.speedFactor * speed);

        p.y += speedY;
        p.x += Math.cos(p.angle) * p.swingWidth;
        p.angle += p.swingSpeed * (0.5 + speed);
        p.life += p.breathSpeed;

        if (p.y < -radius * 2) {
          p.x = Math.random() * width;
          p.y = height + radius * 2;
          p.colorIndex = Math.floor(Math.random() * palette.length);
        }

        const color = palette[p.colorIndex % palette.length];
        const currentOpacity = (Math.sin(p.life) * 0.5 + 0.5) * p.opacityFactor * baseOpacity;

        ctx.save();
        ctx.beginPath();
        ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${color}, ${currentOpacity})`;
        ctx.shadowBlur = radius * 1.4;
        ctx.shadowColor = `rgba(${color}, ${Math.min(1, currentOpacity * 1.4)})`;
        ctx.fill();
        ctx.restore();
      }

      rafId = window.requestAnimationFrame(animate);
    };

    rafId = window.requestAnimationFrame(animate);

    return () => {
      window.removeEventListener("resize", handleResize);
      if (rafId) {
        window.cancelAnimationFrame(rafId);
      }
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    };
  }, [enabled]);

  return (
    <canvas
      ref={canvasRef}
      id="bokeh-canvas"
      aria-hidden="true"
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        width: "100vw",
        height: "100vh",
        pointerEvents: "none",
        zIndex: 2,
        display: enabled ? "block" : "none",
      }}
    />
  );
}
