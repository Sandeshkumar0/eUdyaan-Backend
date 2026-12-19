import { el, heading, link, panel } from "./ui.js";

const pathways = [
  ["counsellors", "Talk to a counsellor", "Browse counsellors and see their open sessions."],
  ["resources", "Explore resources", "Find articles, videos, and other student wellbeing resources."],
  ["practice", "Take a quiet pause", "Try a guided breathing exercise at your own pace."],
];

function pathwayCards(items) {
  return el("div", { class: "pathways" }, items.map(([route, title, description]) =>
    el("a", { class: "pathway", href: "#" + route },
      el("h3", {}, title), el("p", {}, description), el("span", { "aria-hidden": "true" }, "↗"))));
}

export function home({ user }) {
  return [
    el("section", { class: "landing-hero" },
      el("div", { class: "landing-copy" },
        el("p", { class: "eyebrow" }, "Student wellbeing, made accessible."),
        el("h1", {}, "University life is a journey. You don't have to navigate it alone."),
        el("p", { class: "intro" }, "Find someone to talk to, understand how you're feeling, and discover support at your own pace."),
        el("div", { class: "toolbar" }, link("Find support", "support", "button"),
          link("Explore eUdyaan", "about", "button secondary"))),
      el("img", { src: "./assets/campus.webp", alt: "Students walking along tree-lined paths on a university campus", width: 1100, height: 664, fetchpriority: "high" })),
    el("section", { class: "landing-section" }, el("h2", {}, "How can we help today?"), pathwayCards(pathways)),
    el("section", { class: "landing-section student-strip" },
      el("div", {}, el("h2", {}, "Make space for a check-in"),
        el("p", {}, "Notice how you feel and keep a private journal of your check-ins.")),
      link(user ? "Open your dashboard" : "Sign in", user ? "dashboard" : "login", "button"),
      !user && link("Create an account", "signup", "text-link")),
  ];
}

export function supportHub() {
  return [heading("Find support", "Choose the support that fits what you need today."),
    pathwayCards([...pathways.slice(0, 1), ["chat", "Chat with ManSathi", "Explore guided prompts and find support options."],
      ["community", "Connect with students", "Read or join peer discussions."], ...pathways.slice(1)]),
    link("My appointments", "appointments"), link("Urgent help", "urgent", "text-link")];
}

export function urgent() {
  return [heading("Urgent help", "You can seek immediate help at any time."),
    panel(el("h2", {}, "If you are in immediate danger"),
      el("p", {}, "Call your local emergency services or go to the nearest emergency department. If possible, ask someone you trust to stay with you.")),
    panel(el("h2", {}, "Find crisis support"),
      el("p", {}, "Use Find A Helpline to look up crisis and emotional support services in your country."),
      el("a", { class: "button", href: "https://findahelpline.com/" }, "Find a helpline"),
      el("p", {}, "Counselling requests, peer posts and ManSathi conversations are for routine support and should never be used to request emergency help."))];
}

const information = {
  about: ["About eUdyaan", "eUdyaan helps students find counselling, reflect on how they feel, connect with peers and explore wellbeing resources."],
  contact: ["Contact", "For account or service questions, contact your university’s published student support office. For a time-sensitive safety concern, use urgent help."],
  privacy: ["Privacy", "eUdyaan stores account details and entries you submit. Your mood journal is available through your account. Booking details are shared with the servicing team as required. An anonymous community post hides your name from other readers. Avoid sharing identifying information in public posts."],
  terms: ["Terms of use", "Use this service for student wellbeing and routine support. Respect other students and follow your institution’s rules. In emergencies, contact local emergency services."],
  accessibility: ["Accessibility", "Use the skip link and keyboard navigation to move between sections. Account settings provide light, dark and system appearance. The breathing exercise respects your device’s reduced motion preference. Direct accessibility feedback to your university’s student support office."],
  guidelines: ["Community guidelines", "Protect personal information, respect other members and share your own experiences. Avoid diagnosing someone else or giving instructions that could harm them. Use urgent help for emergencies."],
};

export function infoPage(route) {
  const [title, copy] = information[route];
  return [heading(title), panel(el("p", {}, copy),
    route === "about" ? link("Find support", "support") : link("Urgent help", "urgent", "text-link"))];
}
