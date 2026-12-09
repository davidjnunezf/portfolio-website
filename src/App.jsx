import { useCallback, useEffect, useRef, useState } from "react";
import Scene from "./components/Scene";
import ContactForm from "./components/ContactForm";
import { Mark, Arrow, NeonIcon, MapIcon } from "./components/Icons";
import { PLACES } from "./world/City";
import { profile, sections, services, experiences, projects, toolkit } from "./data";

const sectionIds = sections.map((s) => s.id);
const neonColours = ["pink", "cyan", "amber"];
const startExploring = () => /[?&]explore\b/.test(window.location.search) || window.location.hash === "#explore";
const FLY_TO = ["cn", "financial", "scotia", "union", "dome", "harbour", "hall", "market", "islands"];
const WEATHER = [["neon", "Night"], ["dusk", "Dusk"], ["snow", "Snow"], ["rain", "Rain"]];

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
        <span className="hud-time">{exploring ? `${info.riding ? "On the 504 King · " : ""}${info.alt ?? 0} m up · ` : "Toronto "}{time}</span>
      </div>
    </div>
  );
}

// Explore mode: places to fly to, the weather, and a hint about the controls.
function Explore({ exploring, info, worldRef }) {
  const [look, setLook] = useState("neon");
  const [hint, setHint] = useState(true);
  const touch = typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches;
  useEffect(() => {
    if (!exploring) return undefined;
    setHint(true);
    const id = setTimeout(() => setHint(false), 9000);
    return () => clearTimeout(id);
  }, [exploring]);
  const places = FLY_TO.map((id) => PLACES.find((p) => p.id === id));
  const pickLook = (id) => { setLook(id); worldRef.current?.setLook(id); };
  return (
    <div className={`explore ${exploring ? "on" : ""}`} aria-hidden={!exploring} {...(exploring ? {} : { inert: "" })}>
      <nav className="explore-places" aria-label="Fly to a place">
        <h2 className="explore-title">Places</h2>
        <button type="button" className="chip" onClick={() => worldRef.current?.overview()}>Overview</button>
        {places.map((p) => (
          <button type="button" className="chip" key={p.id} onClick={() => worldRef.current?.flyTo(p.id)}>{p.name}</button>
        ))}
        <button type="button" className={`chip chip-ride ${info.riding ? "on" : ""}`} aria-pressed={!!info.riding} onClick={() => worldRef.current?.ride()}>
          {info.riding ? "Get off the 504" : "Ride the 504 King"}
        </button>
      </nav>
      <div className="explore-looks" role="radiogroup" aria-label="Weather">
        {WEATHER.map(([id, label]) => (
          <button type="button" key={id} role="radio" aria-checked={look === id} className={look === id ? "on" : ""} onClick={() => pickLook(id)}>{label}</button>
        ))}
      </div>
      <p className={`explore-hint ${hint ? "" : "gone"}`}>
        {touch
          ? "Drag to move · Pinch to zoom · Twist two fingers to turn · Tap a pin to go there"
          : "Drag to move · Right-drag to turn · Scroll to zoom · WASD to fly · Click a pin to go there"}
      </p>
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
  const explore = useCallback(() => setExploring(true), []);
  const leave = useCallback(() => setExploring(false), []);

  useEffect(() => {
    document.documentElement.classList.toggle("exploring", exploring);
    if (!exploring) return undefined;
    const onKey = (e) => { if (e.key === "Escape") setExploring(false); };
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
      <Explore exploring={exploring} info={info} worldRef={worldRef} />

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
