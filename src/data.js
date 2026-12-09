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

// Order matters: one entry in the side nav per section, one camera stop in the city, one district on the HUD.
export const sections = [
  { id: "home", label: "Home", district: "Harbourfront" },
  { id: "about", label: "About", district: "CN Tower" },
  { id: "layers", label: "What I do", district: "Financial District" },
  { id: "route", label: "Experience", district: "Gardiner Expressway" },
  { id: "work", label: "Work", district: "Downtown" },
  { id: "toolkit", label: "Toolkit", district: "Entertainment District" },
  { id: "contact", label: "Contact", district: "Toronto Island" },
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

// Listed top-down, most recent first: the route runs from the first stop up to where I am now.
export const experiences = [
  {
    stop: "You are here",
    title: "Full-Stack Developer",
    company: "Scotiabank",
    date: "2026 – Present",
    points: [
      "Full-stack development in React and Node.js inside a large Nx monorepo.",
    ],
  },
  {
    stop: "Stop 3",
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
    stop: "Stop 2",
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
    stop: "First stop",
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

// The toolkit, lit up as neon signs on three blocks.
export const toolkit = [
  { group: "Front end", tools: ["HTML", "CSS", "JavaScript", "TypeScript", "React", "Redux", "Tailwind", "Three.js"] },
  { group: "Back end", tools: ["Node.js", "MongoDB"] },
  { group: "Tools", tools: ["Docker", "Git", "Figma"] },
];
