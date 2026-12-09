import { stars, links } from "../data";

const groups = [
  { id: "front", name: "Front end", x: 22, y: 100 },
  { id: "back", name: "Back end", x: 64, y: 100 },
  { id: "tools", name: "Tools", x: 86, y: 100 },
];

// The tech stack drawn as three constellations. On phones it becomes a grouped list.
export default function Constellation() {
  const byName = Object.fromEntries(stars.map((s) => [s.name, s]));
  return (
    <>
      <div className="sky-chart">
        <svg className="sky-lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          {links.map(([a, b]) => (
            <line key={a + b} x1={byName[a].x} y1={byName[a].y} x2={byName[b].x} y2={byName[b].y} vectorEffect="non-scaling-stroke" />
          ))}
        </svg>
        {stars.map((s, i) => (
          <div
            key={s.name}
            className={`star ${s.x > 70 ? "star-left" : ""}`}
            style={{ left: `${s.x}%`, top: `${s.y}%`, animationDelay: `${(i * 0.37) % 3}s` }}
          >
            <span className="star-dot" />
            <span className="star-name">{s.name}</span>
          </div>
        ))}
        {groups.map((g) => (
          <span key={g.id} className="sky-group" style={{ left: `${g.x}%`, top: `${g.y}%` }}>{g.name}</span>
        ))}
      </div>
      <div className="sky-list">
        {groups.map((g) => (
          <div key={g.id} className="sky-list-group">
            <h3>{g.name}</h3>
            <ul>
              {stars.filter((s) => s.group === g.id).map((s) => <li key={s.name}>{s.name}</li>)}
            </ul>
          </div>
        ))}
      </div>
    </>
  );
}
