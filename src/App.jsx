import { useCallback, useEffect, useRef, useState } from "react";
import Scene from "./components/Scene";
import ContactForm from "./components/ContactForm";
import { Mark, Arrow, NeonIcon } from "./components/Icons";
import { profile, sections, services, experiences, projects, toolkit } from "./data";

const sectionIds = sections.map((s) => s.id);
const neonColours = ["pink", "cyan", "amber"];

function TopBar() {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 60);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  return (
    <header className={`topbar ${scrolled ? "scrolled" : ""}`}>
      <a className="brand" href="#home" aria-label={`${profile.name}, back to top`}>
        <Mark />
        <span>{profile.name}</span>
      </a>
      <a className="pill pill-pink" href="#contact">
        Get in touch
        <span className="pill-dot"><Arrow /></span>
      </a>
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
function Hud({ active, minimapRef }) {
  const fmt = () => new Intl.DateTimeFormat("en-CA", { hour: "numeric", minute: "2-digit", timeZone: "America/Toronto" }).format(new Date());
  const [time, setTime] = useState(fmt);
  useEffect(() => {
    const id = setInterval(() => setTime(fmt()), 20000);
    return () => clearInterval(id);
  }, []);
  const quiet = ["route", "work", "contact"].includes(sections[active]?.id);
  return (
    <div className={`hud ${quiet ? "quiet" : ""} ${active === 0 ? "at-home" : ""}`} aria-hidden="true">
      <canvas ref={minimapRef} className="minimap" width="240" height="240" />
      <div className="hud-text">
        <span className="hud-district" key={active}>{sections[active]?.district}</span>
        <span className="hud-time">Toronto {time}</span>
      </div>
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
      <Scene sectionIds={sectionIds} onActive={onActive} minimapRef={minimapRef} />
      <TopBar />
      <SideNav active={active} />
      <Hud active={active} minimapRef={minimapRef} />

      <main>
        <section id="home" className="screen hero">
          <h1 className="display hero-name reveal">{profile.name}</h1>
          <p className="hero-role">{profile.role} in {profile.city}</p>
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
