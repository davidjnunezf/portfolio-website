import { useCallback, useEffect, useRef, useState } from "react";
import Scene from "./components/Scene";
import ContactForm from "./components/ContactForm";
import { Mark, Arrow, NeonIcon, MapIcon } from "./components/Icons";
import { Plus, Minus, Close, Play, Camera, Needle, Pixels, Music } from "./components/ExploreIcons";
import { createMusic } from "./audio/synthwave";
import { createChiptune } from "./audio/chiptune";
import { PLACES } from "./world/City";
import { PLACE_INFO, TOUR } from "./world/placeInfo";
import { profile, sections, services, experiences, projects, toolkit } from "./data";

const sectionIds = sections.map((s) => s.id);
// Graphics: "hd" or "pixel" (HD-2D style). ?render= in the address wins, then the visitor's last choice.
const startRender = () => {
  const q = new URLSearchParams(window.location.search).get("render");
  if (q) return q;
  try { return localStorage.getItem("render") === "pixel" ? "pixel" : "hd"; } catch { return "hd"; }
};

function RenderSwitch({ render, onChange, musicOn, onMusic }) {
  return (
    <div className="render-switch">
      <div role="radiogroup" aria-label="Graphics" className="render-pair">
        {[["hd", "HD"], ["pixel", "Pixel"]].map(([id, label]) => (
          <button key={id} type="button" role="radio" aria-checked={render === id} className={render === id ? "on" : ""} onClick={() => onChange(id)}>{label}</button>
        ))}
      </div>
      <button type="button" className={`music-btn ${musicOn ? "on" : ""}`} aria-pressed={musicOn} onClick={onMusic} title={musicOn ? "Music off" : render === "pixel" ? "Play the 8-bit soundtrack" : "Play the synthwave soundtrack"}>
        <Music /><span className="sr-only">Music</span>
      </button>
    </div>
  );
}
const neonColours = ["pink", "cyan", "amber"];
const startExploring = () => /[?&]explore\b/.test(window.location.search) || window.location.hash === "#explore";
// every pin is here too, so each place card can be reached from the keyboard
const FLY_TO = ["cn", "ripleys", "dome", "roythomson", "entertainment", "financial", "fcp", "td", "scotia", "rbp", "union", "royalyork", "arena", "hall", "sign", "oldhall", "yonge", "flatiron", "market", "harbour", "ferry", "airport", "islands"];
const WEATHER = [["neon", "Night"], ["dusk", "Dusk"], ["snow", "Snow"], ["rain", "Rain"]];
const stamp = () => { const d = new Date(), p = (n) => String(n).padStart(2, "0"); return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`; };

function TopBar({ exploring, onExplore, onExit }) {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 60);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  return (
    <header className={`topbar ${scrolled || exploring ? "scrolled" : ""}`}>
      <a className="brand" href="#home" aria-label={`${profile.name}, back to top`} onClick={exploring ? (e) => { e.preventDefault(); onExit(); } : undefined}>
        <Mark />
        <span>{profile.name}</span>
      </a>
      <div className="topbar-actions">
        {exploring ? (
          <button type="button" className="pill pill-pink" onClick={onExit}>
            Back to the portfolio
            <span className="pill-dot"><Arrow dir="left" /></span>
          </button>
        ) : (
          <>
            <button type="button" className="pill pill-glass pill-explore" onClick={onExplore} aria-label="Explore the city">
              <MapIcon /><span className="pill-explore-text">Explore the city</span>
            </button>
            <a className="pill pill-pink" href="#contact">
              Get in touch
              <span className="pill-dot"><Arrow /></span>
            </a>
          </>
        )}
      </div>
    </header>
  );
}

function SideNav({ active }) {
  return (
    <nav className="sidenav" aria-label="Sections">
      {sections.map((s, i) => (
        <a key={s.id} href={`#${s.id}`} className={i === active ? "on" : ""} aria-current={i === active ? "true" : undefined}>
          <span className="sidenav-tick" />
          <span className="sidenav-label">{s.label}</span>
        </a>
      ))}
    </nav>
  );
}

// Minimap and district name in the corner, like an open-world game's HUD.
function Hud({ active, minimapRef, exploring, info, worldRef }) {
  const fmt = () => new Intl.DateTimeFormat("en-CA", { hour: "numeric", minute: "2-digit", timeZone: "America/Toronto" }).format(new Date());
  const [time, setTime] = useState(fmt);
  useEffect(() => {
    const id = setInterval(() => setTime(fmt()), 20000);
    return () => clearInterval(id);
  }, []);
  const quiet = ["route", "work", "contact"].includes(sections[active]?.id);
  const district = exploring ? info.district || "Downtown Toronto" : sections[active]?.district;
  return (
    <div className={`hud ${exploring ? "exploring" : quiet ? "quiet" : ""} ${active === 0 ? "at-home" : ""}`} aria-hidden="true">
      <canvas
        ref={minimapRef}
        className="minimap"
        width="240"
        height="240"
        onClick={exploring ? (e) => worldRef.current?.pickMinimap(e.clientX, e.clientY) : undefined}
        title={exploring ? "Click the map to go there" : undefined}
      />
      <div className="hud-text">
        <span className="hud-district" key={district}>{district}</span>
        <span className="hud-time">{exploring ? `${info.riding ? "On the 504 King · " : (info.tour ?? -1) >= 0 ? "Guided tour · " : ""}${info.alt ?? 0} m up · ` : "Toronto "}{time}</span>
      </div>
    </div>
  );
}

// A small card about the place you picked: real name, the key numbers, and one good fact.
function PlaceCard({ id, headRef, onFly, onClose }) {
  const about = PLACE_INFO[id];
  const pin = PLACES.find((p) => p.id === id);
  if (!about) return null;
  return (
    <section className="place-card" role="dialog" aria-modal="false" aria-labelledby="place-card-title">
      <p className="place-card-kind">{about.kind}{pin?.note ? <span className="place-card-note">{pin.note}</span> : null}</p>
      <h2 className="place-card-title" id="place-card-title" tabIndex={-1} ref={headRef}>{about.title}</h2>
      {about.facts.length > 0 && (
        <dl className="place-card-facts">
          {about.facts.map(([k, v]) => <div key={k} className={/^[\d.,]+( m| storeys)?$|^\d{4}$/.test(v) ? "num" : "text"}><dt>{k}</dt><dd>{v}</dd></div>)}
        </dl>
      )}
      <p className="place-card-line">{about.line}</p>
      <div className="place-card-actions">
        <button type="button" className="pill pill-pink" onClick={onFly}>Fly here</button>
        <button type="button" className="pill pill-line" onClick={onClose}>Close</button>
      </div>
    </section>
  );
}

// Explore mode: places to fly to, a guided tour, place cards, map controls, photo mode, the weather, and a hint.
function Explore({ exploring, info, worldRef, render, onRender, musicOn, onMusic }) {
  const [look, setLook] = useState("neon");
  const [hint, setHint] = useState(true);
  const [selected, setSelected] = useState(null);
  const [toast, setToast] = useState("");
  const [shooting, setShooting] = useState(false);
  const [flash, setFlash] = useState(0);
  const headRef = useRef(null);
  const openerRef = useRef(null);
  const touch = typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches;
  const touring = (info.tour ?? -1) >= 0;
  const stop = touring ? TOUR[info.tour] : null;
  const world = () => worldRef.current;

  useEffect(() => {
    if (!exploring) { setSelected(null); return undefined; }
    setHint(true);
    const id = setTimeout(() => setHint(false), 9000);
    return () => clearTimeout(id);
  }, [exploring]);

  // a pin clicked in the city opens its card
  useEffect(() => {
    const onSelect = (e) => { if (!PLACE_INFO[e.detail]) return; openerRef.current = null; setSelected(e.detail); setHint(false); };
    window.addEventListener("city:select", onSelect);
    return () => window.removeEventListener("city:select", onSelect);
  }, []);

  useEffect(() => { if (touring) setSelected(null); }, [touring]);
  useEffect(() => { worldRef.current?.highlight(stop || selected); }, [stop, selected, worldRef]);

  useEffect(() => {
    if (!toast) return undefined;
    const id = setTimeout(() => setToast(""), 2400);
    return () => clearTimeout(id);
  }, [toast]);

  useEffect(() => {
    const html = document.documentElement.classList;
    html.toggle("photo-mode", shooting);
    html.toggle("card-open", !!selected);
    html.toggle("touring", touring);
  }, [shooting, selected, touring]);

  const close = useCallback(() => {
    setSelected(null);
    const el = openerRef.current;
    openerRef.current = null;
    if (el?.isConnected) el.focus();
  }, []);

  // Escape closes the card first, then stops the tour; only after that does it leave explore mode (see App)
  useEffect(() => {
    if (!exploring) return undefined;
    const onKey = (e) => {
      if (e.key !== "Escape") return;
      if (selected) { e.preventDefault(); close(); } else if (touring) { e.preventDefault(); worldRef.current?.stopTour(); }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [exploring, selected, touring, close, worldRef]);

  const go = (id, e) => {
    world()?.flyTo(id);
    setSelected(id);
    setHint(false);
    openerRef.current = e.currentTarget;
    // opened from the keyboard: move focus into the card so it gets read; Escape brings it back here
    if (e.detail === 0) requestAnimationFrame(() => headRef.current?.focus());
  };

  const tour = () => {
    if (touring) { world()?.stopTour(); return; }
    setSelected(null);
    setHint(false);
    world()?.startTour(TOUR);
  };

  // Photo mode: hide the interface, render a clean frame, save it as a PNG, then bring everything back.
  const shoot = () => {
    const w = world();
    if (!w || shooting) return;
    setShooting(true);
    setTimeout(() => {
      let ok = false;
      try {
        const url = w.capture([info.district || "Downtown Toronto", `${profile.name} · Toronto at night`]);
        const a = document.createElement("a");
        a.href = url;
        a.download = `toronto-at-night-${stamp()}.png`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        ok = true;
      } catch (err) {
        console.warn("Couldn't save the photo", err);
      }
      setFlash((n) => n + 1);
      setShooting(false);
      setToast(ok ? "Saved" : "Couldn't save the photo");
    }, 420);
  };

  const places = FLY_TO.map((id) => PLACES.find((p) => p.id === id)).filter(Boolean);
  const pickLook = (id) => { setLook(id); world()?.setLook(id); };
  const about = stop && PLACE_INFO[stop];
  return (
    <div className={`explore ${exploring ? "on" : ""} ${selected ? "has-card" : ""} ${touring ? "touring" : ""}`} aria-hidden={!exploring} {...(exploring ? {} : { inert: "" })}>
      <nav className="explore-places" aria-label="Fly to a place">
        <h2 className="explore-title">Places</h2>
        <button type="button" className={`chip chip-tour ${touring ? "on" : ""}`} aria-pressed={touring} onClick={tour}>
          {touring ? <><Close size={13} /> Stop the tour</> : <><Play /> Take the tour</>}
        </button>
        <button type="button" className="chip" onClick={() => world()?.overview()}>Overview</button>
        {places.map((p) => (
          <button type="button" className={`chip ${selected === p.id ? "on" : ""}`} key={p.id} aria-pressed={selected === p.id} onClick={(e) => go(p.id, e)}>{p.name}</button>
        ))}
        <button type="button" className={`chip chip-ride ${info.riding ? "on" : ""}`} aria-pressed={!!info.riding} onClick={() => { setSelected(null); world()?.ride(); }}>
          {info.riding ? "Get off the 504" : "Ride the 504 King"}
        </button>
      </nav>
      <div className="explore-looks" role="radiogroup" aria-label="Weather">
        {WEATHER.map(([id, label]) => (
          <button type="button" key={id} role="radio" aria-checked={look === id} className={look === id ? "on" : ""} onClick={() => pickLook(id)}>{label}</button>
        ))}
      </div>
      <div className="explore-tools" role="group" aria-label="Map controls">
        <button type="button" className="tool" onClick={() => world()?.zoomBy(0.6)} aria-label="Zoom in" title="Zoom in"><Plus /></button>
        <button type="button" className="tool" onClick={() => world()?.zoomBy(1.65)} aria-label="Zoom out" title="Zoom out"><Minus /></button>
        <button type="button" className="tool tool-compass" onClick={() => world()?.faceNorth()} aria-label="Turn to face north" title="Face north"><span className="compass" data-compass><Needle /></span></button>
        <button type="button" className={`tool tool-pixel ${render === "pixel" ? "on" : ""}`} onClick={() => onRender(render === "pixel" ? "hd" : "pixel")} aria-pressed={render === "pixel"} aria-label="Pixel graphics" title={render === "pixel" ? "Back to HD graphics" : "Pixel graphics"}><Pixels /></button>
        <button type="button" className={`tool tool-music ${musicOn ? "on" : ""}`} onClick={onMusic} aria-pressed={musicOn} aria-label="Music" title={musicOn ? "Music off" : "Music on"}><Music /></button>
        <button type="button" className="tool tool-photo" onClick={shoot} aria-label="Save a photo of this view" title="Save a photo"><Camera /></button>
      </div>
      {selected && <PlaceCard key={selected} id={selected} headRef={headRef} onFly={() => world()?.flyTo(selected)} onClose={close} />}
      {about && (
        <div className="tour-caption" key={stop}>
          <div className="tour-head">
            <span className="tour-step">Stop {info.tour + 1} of {TOUR.length}</span>
            <button type="button" className="tour-stop" onClick={() => world()?.stopTour()}>Stop</button>
          </div>
          <h2 className="tour-title">{about.title}</h2>
          <p className="tour-line">{about.tour || about.line}</p>
          <div className="tour-progress" aria-hidden="true">
            {TOUR.map((id, i) => <span key={id} className={i < info.tour ? "done" : i === info.tour ? "now" : ""} />)}
          </div>
        </div>
      )}
      <p className="explore-status" role="status" aria-live="polite">{about ? `Tour stop ${info.tour + 1} of ${TOUR.length}: ${about.title}. ${about.tour || about.line}` : ""}</p>
      <p className={`explore-hint ${hint ? "" : "gone"}`}>
        {touch
          ? "Drag to move · Pinch to zoom · Twist two fingers to turn · Tap a pin to go there"
          : "Drag to move · Right-drag to turn · Scroll to zoom · WASD to fly · Click a pin to go there"}
      </p>
      <p className={`explore-toast ${toast ? "show" : ""}`} role="status" aria-live="polite">{toast}</p>
      {flash > 0 && <div className="shutter" key={flash} aria-hidden="true" />}
    </div>
  );
}

function Rail() {
  const ref = useRef(null);
  const step = (dir) => {
    const el = ref.current;
    const card = el.querySelector(".card");
    el.scrollBy({ left: dir * (card ? card.offsetWidth + 20 : 360), behavior: "smooth" });
  };
  const onKey = (e) => {
    if (e.key === "ArrowRight") { e.preventDefault(); step(1); }
    if (e.key === "ArrowLeft") { e.preventDefault(); step(-1); }
  };
  return (
    <div className="rail-wrap">
      <div className="rail" ref={ref} tabIndex={0} onKeyDown={onKey} aria-label="Projects, use arrow keys to browse">
        {projects.map((p) => (
          <article className="card glass" key={p.name}>
            <div className="card-shot"><img src={p.image} alt={`${p.name} screenshot`} loading="lazy" /></div>
            <div className="card-body">
              <h3>{p.name}</h3>
              <p>{p.text}</p>
              <ul className="tags">{p.tags.map((t) => <li key={t}>{t}</li>)}</ul>
              <a className="pill pill-line" href={p.link} target="_blank" rel="noreferrer">
                {p.linkLabel} <Arrow size={12} />
              </a>
            </div>
          </article>
        ))}
      </div>
      <div className="rail-nav">
        <button type="button" className="round" onClick={() => step(-1)} aria-label="Previous project"><Arrow dir="left" /></button>
        <button type="button" className="round" onClick={() => step(1)} aria-label="Next project"><Arrow dir="right" /></button>
      </div>
    </div>
  );
}

export default function App() {
  const [active, setActive] = useState(0);
  const onActive = useCallback((i) => setActive(i), []);
  const minimapRef = useRef(null);
  const worldRef = useRef(null);
  const [exploring, setExploring] = useState(startExploring);
  const [info, setInfo] = useState({});
  const [render, setRender] = useState(startRender);
  // Music: synthwave with HD graphics, 8-bit with pixel graphics. Started from a click, never on its own.
  const music = useRef(null);
  const [musicOn, setMusicOn] = useState(false);
  const track = useCallback((r) => {
    if (!music.current) music.current = { synth: createMusic(), chip: createChiptune() };
    return r === "pixel" ? music.current.chip : music.current.synth;
  }, []);
  const toggleMusic = useCallback(() => {
    const t = track(render);
    if (musicOn) t.stop(); else t.start();
    setMusicOn(!musicOn);
  }, [musicOn, render, track]);
  const changeRender = useCallback((r) => {
    if (musicOn && r !== render) { track(render).stop(); track(r).start(); }
    setRender(r);
  }, [musicOn, render, track]);
  useEffect(() => () => { music.current?.synth.dispose(); music.current?.chip.dispose(); }, []);
  const explore = useCallback(() => setExploring(true), []);

  useEffect(() => {
    worldRef.current?.setRender(render);
    document.documentElement.classList.toggle("pixel", render === "pixel");
    try { localStorage.setItem("render", render); } catch { /* private mode: the choice just isn't remembered */ }
  }, [render]);
  const leave = useCallback(() => setExploring(false), []);

  useEffect(() => {
    document.documentElement.classList.toggle("exploring", exploring);
    if (!exploring) return undefined;
    // Explore handles Escape first (closing a place card or stopping the tour) and marks the event when it does
    const onKey = (e) => { if (e.key === "Escape" && !e.defaultPrevented) setExploring(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [exploring]);

  useEffect(() => {
    const els = document.querySelectorAll(".reveal");
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } });
    }, { rootMargin: "0px 0px -10% 0px" });
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  const year = new Date().getFullYear();
  let sign = 0;

  return (
    <>
      <Scene sectionIds={sectionIds} onActive={onActive} minimapRef={minimapRef} worldRef={worldRef} exploring={exploring} onInfo={setInfo} />
      <TopBar exploring={exploring} onExplore={explore} onExit={leave} />
      <SideNav active={active} />
      <Hud active={active} minimapRef={minimapRef} exploring={exploring} info={info} worldRef={worldRef} />
      <Explore exploring={exploring} info={info} worldRef={worldRef} render={render} onRender={changeRender} musicOn={musicOn} onMusic={toggleMusic} />
      <RenderSwitch render={render} onChange={changeRender} musicOn={musicOn} onMusic={toggleMusic} />

      <main {...(exploring ? { inert: "" } : {})}>
        <section id="home" className="screen hero">
          <h1 className="display hero-name reveal">{profile.name}</h1>
          <p className="hero-role">{profile.role} in {profile.city}</p>
          <button type="button" className="pill pill-glass hero-explore" onClick={explore}>
            <MapIcon /> Explore the city
          </button>
          <a className="scroll-cue" href="#about">
            <span>Scroll to start</span>
            <span className="scroll-line" />
          </a>
        </section>

        <section id="about" className="screen about">
          <div className="split reveal">
            <span className="display split-word">Full</span>
            <span className="floors" aria-label="Web, mobile and backend">
              <span>Web</span><span>Mobile</span><span>Backend</span>
            </span>
            <span className="display split-word">Stack</span>
          </div>
          <p className="lede">
            I'm a software developer working in TypeScript and JavaScript, with React, Node.js and Three.js as home turf.
            I learn fast and work closely with the people I build for, aiming for software that is efficient, scalable and
            easy to use. Right now I'm a full-stack developer at <strong>{profile.current}</strong>.
          </p>
        </section>

        <section id="layers" className="screen layers">
          <h2 className="display kicker reveal">Built for every layer</h2>
          <div className="layers-grid">
            {services.map((s, i) => (
              <div className={`layer neon-${neonColours[i % 3]}`} key={s.title}>
                <NeonIcon glyph={s.glyph} />
                <div className="layer-text">
                  <h3>{s.title}</h3>
                  <p>{s.text}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section id="route" className="screen route">
          <div className="route-panel glass">
            <h2 className="display reveal">The route</h2>
            <p className="sub">Four stops so far, most recent first. The line keeps going.</p>
            <ol className="line">
              <li className="line-next" aria-hidden="true"><span className="line-dot" /><p>Next stop</p></li>
              {experiences.map((x, i) => (
                <li key={x.company} className={i === 0 ? "here" : ""}>
                  <span className="line-dot" aria-hidden="true" />
                  <p className="line-stop">{x.stop}<span className="line-date">{x.date}</span></p>
                  <h3>{x.company}</h3>
                  <p className="line-role">{x.title}</p>
                  <ul>{x.points.map((pt) => <li key={pt}>{pt}</li>)}</ul>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="work" className="screen work">
          <div className="work-head">
            <h2 className="display reveal">Selected work</h2>
            <p className="sub">Seven projects, from platforms for the British Columbia government to experiments of my own.</p>
          </div>
          <Rail />
        </section>

        <section id="toolkit" className="screen toolkit">
          <div className="toolkit-head">
            <h2 className="display reveal">After hours</h2>
            <p className="sub">The tools I reach for, lit up.</p>
          </div>
          <div className="signs">
            {toolkit.map((g) => (
              <div className="sign-block" key={g.group}>
                <h3>{g.group}</h3>
                <ul>
                  {g.tools.map((t) => {
                    const c = neonColours[sign % 3];
                    const flicker = sign === 4 || sign === 9 ? " flicker" : "";
                    sign += 1;
                    return <li key={t} className={`neon neon-${c}${flicker}`}>{t}</li>;
                  })}
                </ul>
              </div>
            ))}
          </div>
        </section>

        <section id="contact" className="screen contact">
          <div className="contact-grid">
            <div className="contact-copy">
              <h2 className="display contact-title reveal">Let's build something good</h2>
              <p className="sub">Send a note about a project, a role, or anything you're building.</p>
              <div className="contact-actions">
                <a className="pill pill-pink" href={`mailto:${profile.email}`}>
                  {profile.email}
                  <span className="pill-dot"><Arrow /></span>
                </a>
                <a className="pill pill-glass" href={profile.github} target="_blank" rel="noreferrer">
                  GitHub <Arrow size={12} />
                </a>
              </div>
            </div>
            <ContactForm />
          </div>
          <footer className="footer">
            <span className="brand"><Mark size={22} /> {profile.name}</span>
            <span className="display footer-line">See you downtown.</span>
            <span>© {year} · {profile.city} · Map data © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a></span>
          </footer>
        </section>
      </main>
    </>
  );
}
