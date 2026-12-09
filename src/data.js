import met from "./assets/met.webp";
import metGuide from "./assets/met-guide.webp";
import epicSubmit from "./assets/epic-submit.webp";
import multivent from "./assets/multivent.webp";
import metaversus from "./assets/metaversus.webp";
import youtubeClone from "./assets/youtube-clone.webp";
import amazonClone from "./assets/amazon-clone.webp";

export const profile = {
  name: "David Nunez",
  role: "Full-stack developer",
  city: "Toronto",
  email: "davidjnunezf@gmail.com",
  github: "https://github.com/davidjnunezf",
  current: "Scotiabank",
};

// Order matters: one diamond in the side nav per section, and one camera stop in the 3D scene.
export const sections = [
  { id: "home", label: "Home" },
  { id: "about", label: "About" },
  { id: "layers", label: "What I do" },
  { id: "climb", label: "Experience" },
  { id: "work", label: "Work" },
  { id: "toolkit", label: "Toolkit" },
  { id: "contact", label: "Contact" },
];

export const services = [
  {
    title: "Web",
    text: "Interfaces and web apps in React, Redux and Tailwind, with Three.js when a page deserves a third dimension.",
    glyph: "web",
  },
  {
    title: "Mobile",
    text: "Cross-platform apps in React Native, from real-time stories to push notifications.",
    glyph: "mobile",
  },
  {
    title: "Backend",
    text: "APIs and data in Node.js, Python Flask, Postgres and MongoDB, shipped in Docker containers.",
    glyph: "backend",
  },
  {
    title: "Founder",
    text: "Started ThinkLit and LitKit, so I think about the product and the business as well as the code.",
    glyph: "founder",
  },
];

// Listed top-down: the most recent role is the summit.
export const experiences = [
  {
    camp: "Summit",
    title: "Full-Stack Developer",
    company: "Scotiabank",
    date: "2026 – Present",
    points: [
      "Full-stack development in React and Node.js inside a large Nx monorepo.",
    ],
  },
  {
    camp: "Camp three",
    title: "Full-Stack Developer",
    company: "AOT Technologies",
    date: "Apr 2022 – 2026",
    points: [
      "Built an engagement platform for the British Columbia government with React, Redux, Jest, Python Flask, OpenShift, Docker and Postgres.",
      "Implemented multitenancy so several organizations can run on the platform at once.",
      "Added authentication and authorization with Flask-Login and JWT, and automated tests with Jest.",
      "Wrote and deployed the team's user guide in Jekyll.",
    ],
  },
  {
    camp: "Camp two",
    title: "Founder & Full-Stack Developer",
    company: "LitKit",
    date: "Jan 2021 – Feb 2022",
    points: [
      "Restructured the database to cut reads and writes by 30%.",
      "Built real-time stories and a host system for creating parties live.",
      "Integrated Stripe for payments and set up push notifications.",
    ],
  },
  {
    camp: "Base camp",
    title: "Founder & Full-Stack Developer",
    company: "ThinkLit",
    date: "Mar 2020 – Apr 2021",
    points: [
      "Built custom client websites in React and Firebase.",
      "Designed screen and site mockups, with responsive, cross-browser builds.",
    ],
  },
];

export const projects = [
  {
    name: "MET",
    text: "Modern Engagement Tools, a multi-tenant platform the British Columbia government uses to talk with the public about projects.",
    tags: ["React", "Flask", "Postgres"],
    image: met,
    link: "https://engage.eao.gov.bc.ca/",
    linkLabel: "Live site",
  },
  {
    name: "EPIC.submit",
    text: "A portal for the British Columbia government to manage environmental projects.",
    tags: ["React", "Flask", "Postgres"],
    image: epicSubmit,
    link: "https://github.com/bcgov/EPIC.submit",
    linkLabel: "Source",
  },
  {
    name: "Multivent",
    text: "A marketplace that connects vendors with event planners.",
    tags: ["React", "Node.js", "NestJS", "Firebase", "Python"],
    image: multivent,
    link: "https://multivent-app-davidjnunezfs-projects.vercel.app/",
    linkLabel: "Live site",
  },
  {
    name: "MET User Guide",
    text: "The user guide for MET, which I deployed and maintained for my team.",
    tags: ["Jekyll", "Ruby", "JavaScript"],
    image: metGuide,
    link: "https://bcgov.github.io/met-guide/",
    linkLabel: "Live site",
  },
  {
    name: "Metaversus",
    text: "A concept website for a metaverse game.",
    tags: ["Next.js", "Framer Motion", "Tailwind"],
    image: metaversus,
    link: "https://metaverse-site-d3fehz92f-davidjnunezf.vercel.app/",
    linkLabel: "Live site",
  },
  {
    name: "YouTube Clone",
    text: "A YouTube home page with browsable categories, powered by RapidAPI.",
    tags: ["React", "RapidAPI", "Material UI"],
    image: youtubeClone,
    link: "https://youtube-clone-ivory.vercel.app/",
    linkLabel: "Live site",
  },
  {
    name: "Amazon Clone",
    text: "A storefront clone with a working cart and Stripe checkout.",
    tags: ["React", "Stripe", "Firebase"],
    image: amazonClone,
    link: "https://clone-6d92d.web.app/",
    linkLabel: "Live site",
  },
];

// Positions are percentages inside the constellation box; links join stars into three figures.
export const stars = [
  { name: "HTML", x: 8, y: 62, group: "front" },
  { name: "CSS", x: 16, y: 40, group: "front" },
  { name: "JavaScript", x: 27, y: 22, group: "front" },
  { name: "TypeScript", x: 38, y: 38, group: "front" },
  { name: "React", x: 30, y: 62, group: "front" },
  { name: "Redux", x: 19, y: 82, group: "front" },
  { name: "Tailwind", x: 42, y: 80, group: "front" },
  { name: "Three.js", x: 50, y: 14, group: "front" },
  { name: "Node.js", x: 62, y: 46, group: "back" },
  { name: "MongoDB", x: 72, y: 70, group: "back" },
  { name: "Docker", x: 80, y: 30, group: "tools" },
  { name: "Git", x: 90, y: 52, group: "tools" },
  { name: "Figma", x: 88, y: 84, group: "tools" },
];

export const links = [
  ["HTML", "CSS"], ["CSS", "JavaScript"], ["JavaScript", "TypeScript"], ["TypeScript", "React"],
  ["React", "HTML"], ["React", "Redux"], ["React", "Tailwind"], ["JavaScript", "Three.js"],
  ["TypeScript", "Node.js"], ["Node.js", "MongoDB"], ["Node.js", "Docker"],
  ["Docker", "Git"], ["Git", "Figma"],
];
