import { api, hasSession, setToken } from "./api.js";
import { action, dateTime, el, empty, field, form, heading, link, panel, shortDate } from "./ui.js";
import { community, post, chat } from "./community.js";
import { home, supportHub, urgent, infoPage } from "./site.js";
import { support, counsellor, appointments, updates, resources, practice } from "./support.js";

const main = document.querySelector("main");
const navigation = document.querySelector("#navigation");
const account = document.querySelector("#account");
const publicNav = [["support", "Find support"], ["resources", "Resources"], ["community", "Community"], ["chat", "ManSathi"]];
const moods = ["calm", "happy", "neutral", "anxious", "sad", "angry"];
const themeKey = "eudyaan.web.theme";
const anonymousKey = "eudyaan.web.anonymous";
document.documentElement.dataset.theme = localStorage.getItem(themeKey) || "system";

let user;
let currentView;
const go = (route) => { location.hash = route; };
const signInCard = (message) => panel(el("p", {}, message), link("Sign in", "login", "button"), link("Create account", "signup"));

function localDate() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}

async function dashboard(context) {
  if (!user) return [heading("Your dashboard"), signInCard("Sign in to see your dashboard.")];
  const today = localDate();
  const checkin = panel(el("h2", {}, "How are you feeling today?"), empty("Loading your check-in…"));
  const hero = heading("Welcome, " + user.name.split(/\s+/)[0] + ".", shortDate(new Date()));
  const cards = el("section", { class: "home-side" }, el("h2", {}, "Find your next step"),
    [["community", "Community", "Connect with other students"],
      ["chat", "ManSathi", "Explore guided support"],
      ["practice", "Guided breathing", "Pause and reset"],
      ["resources", "Resources", "Browse the library"]].map(([route, title, description]) =>
      el("a", { class: "quick-link", href: "#" + route },
        el("span", {}, el("strong", {}, title), el("small", {}, description)), el("span", { "aria-hidden": "true" }, "↗"))));
  const upcoming = panel(el("h2", {}, "Upcoming appointments"), empty("Loading appointments…"));
  try {
    const { items: [next] } = await context.get("/appointments?status=confirmed&upcoming=true&limit=1");
    upcoming.lastChild.replaceWith(next ? el("p", {}, dateTime(next.date)) : empty("No confirmed upcoming appointments."),
      link("My appointments", "appointments"));
  } catch (error) {
    if (error.name === "AbortError" || error.status === 401) throw error;
    upcoming.lastChild.replaceWith(empty(error.message), action("Retry", render));
  }
  try {
    const [entry] = await context.get("/moods?from=" + today + "&to=" + today);
    checkin.lastChild.replaceWith(checkinForm(context, today, entry), link("View mood journal", "journal"));
  } catch (error) {
    if (error.name === "AbortError" || error.status === 401) throw error;
    checkin.lastChild.replaceWith(empty(error.message), action("Retry", render));
  }
  return [hero, el("div", { class: "dashboard" }, checkin, el("div", { class: "stack" }, upcoming, cards))];
}

function checkinForm(context, date, entry) {
  const editor = form([
    el("fieldset", {}, el("legend", {}, "Choose a mood"), el("div", { class: "moods" },
      moods.map((value) => el("label", { class: "mood" },
        el("input", { type: "radio", name: "mood", value, required: true, checked: value === entry?.mood }),
        el("span", {}, value))))),
    field("Add a private note (optional)", "journalEntry", { maxlength: 5000, rows: 3 }, "textarea"),
  ], "Save check-in", async (values) => {
    await api("/moods", { method: "POST", body: { ...values, date } });
    if (context.signal.aborted) return;
    if (location.hash === "#journal") return render();
    go("journal");
  });
  editor.querySelector("textarea").value = entry?.journalEntry || "";
  return editor;
}

async function journal(context) {
  if (!user) return [heading("Mood journal"), signInCard("Sign in to see your mood journal.")];
  const today = localDate();
  const selected = context.filters.get("date") || today;
  const [entries, [entry]] = await Promise.all([context.get("/moods"),
    context.get("/moods?" + new URLSearchParams({ from: selected, to: selected }))]);
  return [heading("Mood journal", "Look back at your private daily check-ins."),
    panel(el("h2", {}, "Check in for " + selected),
      form([field("Entry date", "date", { type: "date", value: selected, max: today, required: true })],
        "Open date", ({ date }) => {
          const route = "journal?date=" + encodeURIComponent(date);
          if (location.hash === "#" + route) render();
          else go(route);
        }), checkinForm(context, selected, entry)),
    entries.length ? el("div", { class: "stack" }, entries.toReversed().map((entry) => panel(
      el("h2", { class: "capitalize" }, entry.mood), el("p", { class: "muted" }, entry.date),
      entry.journalEntry && el("p", { class: "preserve" }, entry.journalEntry),
      link("Edit entry", "journal?date=" + entry.date),
      action("Delete entry", async () => {
        if (!confirm("Delete this check-in?")) return;
        await api("/moods/" + entry.id, { method: "DELETE" });
        if (!context.signal.aborted) render();
      })))) : empty("Your first check-in will appear here.")];
}

function auth(signup) {
  if (user) return [heading("You’re signed in"), link("Open your profile", "profile", "button")];
  return el("div", { class: "narrow" }, heading(signup ? "Create your account" : "Welcome back"),
    panel(form([
      signup && field("Name", "name", { required: true, minlength: 2, maxlength: 100, autocomplete: "name" }),
      field("Email", "email", { type: "email", required: true, maxlength: 254, autocomplete: "email" }),
      field("Password", "password", { type: "password", required: true, minlength: signup ? 10 : 1,
        maxlength: 72, autocomplete: signup ? "new-password" : "current-password" }),
    ], signup ? "Create account" : "Sign in", async (values) => {
      const session = await api("/auth/" + (signup ? "signup" : "login"), { method: "POST", body: values });
      setToken(session.token);
      user = session.user;
      go("dashboard");
    }),
    link(signup ? "Already have an account? Sign in" : "New to eUdyaan? Create an account", signup ? "login" : "signup", "text-link"),
    link("Continue as guest", "home", "text-link")));
}

function profile() {
  const theme = el("select", { "aria-label": "Appearance" },
    ["system", "light", "dark"].map((value) => el("option", { value }, value)));
  theme.value = document.documentElement.dataset.theme;
  theme.addEventListener("change", () => {
    localStorage.setItem(themeKey, theme.value);
    document.documentElement.dataset.theme = theme.value;
  });
  const anonymity = el("input", { type: "checkbox", checked: localStorage.getItem(anonymousKey) !== "false" });
  anonymity.addEventListener("change", () => localStorage.setItem(anonymousKey, String(anonymity.checked)));

  return [heading("Profile & settings"), user ? panel(el("h2", {}, "Personal details"),
    el("p", { class: "muted" }, user.email), form([
      field("Name", "name", { value: user.name, required: true, minlength: 2, maxlength: 100 }),
      field("School (optional)", "schoolInfo", { value: user.schoolInfo || "", maxlength: 200 }),
    ], "Save profile", async (values, node) => {
      user = await api("/auth/me", { method: "PATCH", body: values });
      node.querySelector("[role=status]").textContent = "Profile saved.";
    })) : signInCard("Sign in to manage your account and see your private activity."),
    panel(el("h2", {}, "Preferences"), el("label", { class: "field" }, "Appearance", theme),
      el("label", { class: "checkbox" }, anonymity, "Post anonymously by default"),
      link("Mood journal", "journal"), link("My appointments", "appointments")),
    user && panel(el("h2", {}, "Login & security"), form([
      field("Current password", "currentPassword", { type: "password", required: true, maxlength: 72, autocomplete: "current-password" }),
      field("New password", "newPassword", { type: "password", required: true, minlength: 10, maxlength: 72, autocomplete: "new-password" }),
    ], "Change password", async (values) => {
      await api("/auth/change-password", { method: "POST", body: values });
      endSession();
    }), action("Sign out of all sessions", async () => {
      try {
        await api("/auth/logout", { method: "POST" });
      } catch (error) {
        if (error.status !== 401) throw error;
      }
      endSession();
    })), user && action("Sign out of this tab", endSession)];
}

function endSession() {
  user = undefined;
  setToken(null);
  if (location.hash === "#login") render();
  else go("login");
}

const pages = { home, dashboard, community, post, chat, chatbot: chat, mansathi: chat,
  book: counsellor, support: (context) => context.id ? support(context) : supportHub(),
  counsellors: support, counsellor, appointments, updates, urgent, breathing: practice,
  ...Object.fromEntries(["about", "contact", "privacy", "terms", "accessibility", "guidelines"]
    .map((route) => [route, () => infoPage(route)])),
  resources, practice, journal, profile, login: () => auth(false), signup: () => auth(true) };

async function render() {
  currentView?.abort();
  const controller = new AbortController();
  currentView = controller;
  const [path, query] = (location.hash.slice(1) || "home").split("?");
  const [route, parameter] = path.split("/");
  if (route === "main") return;
  const active = ({ post: "community", counsellors: "support", counsellor: "support", appointments: "support", practice: "support", journal: "dashboard" })[route] || route;
  const navItems = user ? [["dashboard", "Dashboard"], ...publicNav, ["updates", "Updates"]] : publicNav;
  navigation.replaceChildren(...navItems.map(([id, title]) =>
    el("a", { href: "#" + id, "aria-current": id === active ? "page" : null }, title)));
  account.textContent = user ? "Profile" : "Sign in";
  account.href = user ? "#profile" : "#login";
  main.replaceChildren(empty("Loading…"));
  const context = {
    user, filters: new URLSearchParams(query), id: Number(parameter), page: Math.max(Number(parameter) || 1, 1), go, render,
    signInCard, anonymous: localStorage.getItem(anonymousKey) !== "false",
    get: (path) => api(path, { signal: controller.signal }),
    signal: controller.signal,
  };
  try {
    const view = Object.hasOwn(pages, route) ? await pages[route](context) :
      [heading("Page not found"), link("Back to home", "home")];
    if (!controller.signal.aborted) {
      main.replaceChildren(...[view].flat(Infinity).filter(Boolean));
      document.title = (main.querySelector("h1")?.textContent || "Student wellbeing") + " · eUdyaan";
    }
  } catch (error) {
    if (controller.signal.aborted) return;
    if (error.status === 401 && user) {
      endSession();
      return;
    }
    main.replaceChildren(heading("Unable to load this page"), empty(error.message), action("Try again", render));
  }
}

document.querySelector(".skip").addEventListener("click", (event) => {
  event.preventDefault();
  main.focus();
});
window.addEventListener("hashchange", () => {
  render();
  main.focus();
  window.scrollTo(0, 0);
});

if (hasSession()) {
  try {
    user = await api("/auth/me");
  } catch (error) {
    if (error.status === 401) setToken(null);
    else main.replaceChildren(heading("Unable to restore your session"), empty(error.message),
      action("Retry", () => location.reload()), action("Continue as guest", () => {
        setToken(null);
        render();
      }));
  }
}
if (user || !hasSession()) render();
