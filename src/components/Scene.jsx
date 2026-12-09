import { useEffect, useRef } from "react";
import World from "../world/World";

// Fixed full-screen WebGL layer. Reads the page's scroll and flies the camera to match.
export default function Scene({ sectionIds, onActive }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let world;
    try {
      world = new World(canvas, { reducedMotion: reduced });
      document.documentElement.classList.add("has-world");
    } catch (err) {
      console.warn("WebGL unavailable, showing the painted fallback.", err);
      document.documentElement.classList.add("no-world");
      return undefined;
    }

    let stops = [];
    const measure = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      stops = sectionIds.map((id, i) => {
        const el = document.getElementById(id);
        if (!el) return 0;
        const centre = el.offsetTop + el.offsetHeight / 2 - window.innerHeight / 2;
        return i === 0 ? 0 : Math.min(max, Math.max(0, centre));
      });
      for (let i = 1; i < stops.length; i++) stops[i] = Math.max(stops[i], stops[i - 1] + 1);
    };
    let active = -1;
    const update = () => {
      const y = window.scrollY;
      let t = stops.length - 1;
      for (let i = 0; i < stops.length - 1; i++) {
        if (y < stops[i + 1]) { t = i + Math.max(0, (y - stops[i]) / (stops[i + 1] - stops[i])); break; }
      }
      world.setProgress(t);
      const a = Math.round(t);
      if (a !== active) { active = a; onActive?.(a); }
    };
    const onResize = () => { measure(); update(); };

    measure();
    update();
    requestAnimationFrame(() => canvas.classList.add("ready"));
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", onResize);
    const ro = new ResizeObserver(onResize);
    ro.observe(document.body);

    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", onResize);
      ro.disconnect();
      world.dispose();
    };
  }, [sectionIds, onActive]);

  return (
    <div className="scene" aria-hidden="true">
      <div className="scene-fallback">
        <svg viewBox="0 0 1200 600" preserveAspectRatio="xMidYMax slice">
          <path d="M0 420 L160 250 L260 330 L420 150 L520 260 L600 90 L720 280 L820 200 L960 330 L1080 230 L1200 320 V600 H0Z" fill="#2c5a3d" />
          <path d="M0 480 L140 360 L300 450 L460 330 L640 460 L800 360 L980 470 L1200 380 V600 H0Z" fill="#1f4632" />
          <path d="M600 90 L560 170 L590 160 L610 200 L640 150 Z" fill="#a9c64d" opacity="0.6" />
        </svg>
      </div>
      <canvas ref={canvasRef} className="scene-canvas" />
    </div>
  );
}
