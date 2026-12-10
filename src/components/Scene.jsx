import { useEffect, useRef } from "react";
import City from "../world/City";
import Flat2D from "../world/Flat2D";

// How much to darken the city behind each section's text, in section order.
// The opening skyline stays bright; sections with more to read get more shade.
const SHADE = [0, 0.55, 0.6, 0.35, 0.7, 0.5, 0.38];

// Fixed full-screen WebGL city. Reads the page's scroll and flies the camera to match,
// or hands the camera to the visitor in explore mode.
export default function Scene({ sectionIds, onActive, minimapRef, worldRef, exploring, onInfo, render = "hd" }) {
  const canvasRef = useRef(null);
  const flatRef = useRef(null);
  const shadeRef = useRef(null);
  const labelsRef = useRef(null);
  const labels2dRef = useRef(null);
  const cityRef = useRef(null);
  const flat = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let world;
    try {
      world = new City(canvas, { reducedMotion: reduced, minimap: minimapRef?.current, labels: labelsRef.current, onInfo });
      cityRef.current = world;
      if (worldRef) worldRef.current = world;
      // the 2D pixel style: same data, drawn on its own canvas, idle until chosen
      flat.current = new Flat2D(flatRef.current, { minimap: minimapRef?.current, labels: labels2dRef.current, onInfo, reducedMotion: reduced });
      world.ready.then(() => { if (world.blds2d) flat.current?.setData({ blds: world.blds2d, roads: world.roads, rails: world.rails }); });
      document.documentElement.classList.add("has-world");
    } catch (err) {
      console.warn("WebGL unavailable, showing the flat skyline instead.", err);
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
      flat.current?.setProgress(t);
      const i = Math.min(SHADE.length - 2, Math.floor(t)), f = t - i;
      if (shadeRef.current) shadeRef.current.style.opacity = String(SHADE[i] + (SHADE[i + 1] - SHADE[i]) * f);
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
      flat.current?.dispose();
      flat.current = null;
      cityRef.current = null;
      if (worldRef) worldRef.current = null;
    };
  }, [sectionIds, onActive, minimapRef, worldRef, onInfo]);

  // HD and Pixel draw the 3D city; 2D hands the screen (and the explore controls) to the pixel-art canvas
  useEffect(() => {
    const city = cityRef.current, f = flat.current;
    if (!city || !f) return;
    const two = render === "2d";
    if (two) {
      city.setExplore(false);
      city.setActive(false);
      f.setActive(true);
      if (worldRef) worldRef.current = f;
    } else {
      f.setExplore(false);
      f.setActive(false);
      city.setActive(true);
      city.setRender(render);
      if (worldRef) worldRef.current = city;
    }
  }, [render, worldRef]);

  useEffect(() => {
    worldRef?.current?.setExplore(exploring);
  }, [exploring, worldRef, render]);

  return (
    <>
    <div className="scene" aria-hidden="true">
      <div className="scene-fallback">
        <svg viewBox="0 0 1200 600" preserveAspectRatio="xMidYMax slice">
          <rect x="0" y="470" width="1200" height="130" fill="#0b0d22" />
          <g fill="#151833">
            <rect x="380" y="330" width="60" height="140" /><rect x="450" y="280" width="50" height="190" /><rect x="510" y="300" width="70" height="170" />
            <rect x="600" y="250" width="56" height="220" /><rect x="670" y="310" width="64" height="160" /><rect x="750" y="350" width="80" height="120" />
          </g>
          <rect x="296" y="120" width="8" height="350" fill="#2a2147" />
          <ellipse cx="300" cy="300" rx="26" ry="9" fill="#ff4f9a" opacity="0.8" />
        </svg>
      </div>
      <canvas ref={canvasRef} className="scene-canvas" />
      <canvas ref={flatRef} className="flat-canvas" />
      <div ref={shadeRef} className="scene-shade" />
    </div>
    <div ref={labelsRef} className="places" />
    <div ref={labels2dRef} className="places" />
    </>
  );
}
