import { useCallback, useEffect, useRef, useState } from "react";
import Scene from "./components/Scene";
import Constellation from "./components/Constellation";
import ContactForm from "./components/ContactForm";
import { Mark, Arrow, DiamondIcon } from "./components/Icons";
import { profile, sections, services, experiences, projects } from "./data";

const sectionIds = sections.map((s) => s.id);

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
      <p className="topbar-tag">{profile.role} in {profile.city}</p>
      <a className="pill pill-glass" href="#contact">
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
          <span className="sidenav-diamond" />
          <span className="sidenav-label">{s.label}</span>
        </a>
      ))}
    </nav>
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

  // Display titles drift in once, the way the scene reveals itself.
  useEffect(() => {
    const els = document.querySelectorAll(".reveal");
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } });
    }, { rootMargin: "0px 0px -10% 0px" });
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  const year = new Date().getFullYear();

  return (
    <>
      <Scene sectionIds={sectionIds} onActive={onActive} />
      <TopBar />
      <SideNav active={active} />

      <main>
        <section id="home" className="screen hero">
          <h1 className="display hero-name reveal">{profile.name}</h1>
          <a className="scroll-cue" href="#about">
            <span>Scroll to start</span>
            <span className="scroll-line" />
          </a>
        </section>

        <section id="about" className="screen about">
          <div className="split reveal">
            <span className="display split-word">Full</span>
            <span className="split-diamond"><span>Web. Mobile.<br />Backend.</span></span>
            <span className="display split-word">Stack</span>
          </div>
          <p className="lede">
            I'm a software developer working in TypeScript and JavaScript, with React, Node.js and Three.js as home turf.
            I learn fast and work closely with the people I build for, aiming for software that is efficient, scalable and
            easy to use. Right now I'm a full-stack developer at <strong>{profile.current}</strong>.
          </p>
        </section>

        <section id="layers" className="screen layers">
          <h2 className="display kicker reveal"><span>Built for</span> <span>every layer</span></h2>
          <div className="layers-grid">
            {services.map((s) => (
              <div className="layer" key={s.title}>
                <DiamondIcon glyph={s.glyph} />
                <div className="layer-text">
                  <h3>{s.title}</h3>
                  <p>{s.text}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section id="climb" className="screen climb">
          <div className="climb-panel glass">
            <h2 className="display reveal">The climb</h2>
            <p className="sub">Three camps and a summit, most recent first.</p>
            <ol className="trail">
              {experiences.map((x) => (
                <li key={x.company} className={x.camp === "Summit" ? "summit" : ""}>
                  <span className="trail-marker" aria-hidden="true" />
                  <p className="trail-camp">{x.camp}<span className="trail-date">{x.date}</span></p>
                  <h3>{x.company}</h3>
                  <p className="trail-role">{x.title}</p>
                  <ul>{x.points.map((pt) => <li key={pt}>{pt}</li>)}</ul>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="work" className="screen work">
          <div className="work-head">
            <h2 className="display stacked reveal"><small>Where ideas</small>Flow</h2>
            <p className="sub">Seven projects, from platforms for the British Columbia government to experiments of my own.</p>
          </div>
          <Rail />
        </section>

        <section id="toolkit" className="screen toolkit">
          <div className="toolkit-head">
            <h2 className="display reveal">The toolkit</h2>
            <p className="sub">Thirteen tools I reach for, charted like a night sky.</p>
          </div>
          <Constellation />
        </section>

        <section id="contact" className="screen contact">
          <div className="contact-grid">
            <div className="contact-copy">
              <h2 className="display contact-title reveal">Let's build something good</h2>
              <p className="sub">Send a note about a project, a role, or anything you're building.</p>
              <div className="contact-actions">
                <a className="pill pill-lime" href={`mailto:${profile.email}`}>
                  {profile.email}
                  <span className="pill-dot dark"><Arrow /></span>
                </a>
                <a className="pill pill-glass" href={profile.github} target="_blank" rel="noreferrer">
                  GitHub <Arrow size={12} />
                </a>
              </div>
            </div>
            <ContactForm />
          </div>
          <footer className="footer">
            <span className="brand"><Mark size={20} /> {profile.name}</span>
            <span className="display footer-line">See you at the summit.</span>
            <span>© {year} · {profile.city}</span>
          </footer>
        </section>
      </main>
    </>
  );
}
