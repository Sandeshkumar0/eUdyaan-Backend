import { api } from "./api.js";
import { action, dateTime, el, empty, field, form, heading, link, pager, panel } from "./ui.js";

export async function support(context) {
  const { items, pagination } = await context.get("/doctors?page=" + context.page);
  return [heading("Find support", "Explore counsellors, guided practices, and resources."),
    el("div", { class: "toolbar" }, link("Guided practice", "practice"), link("Resource library", "resources"),
      link("My appointments", "appointments")),
    el("h2", {}, "Counsellors"),
    items.length ? el("div", { class: "card-grid" }, items.map((doctor) => panel(
      el("span", { class: "quick-icon", "aria-hidden": "true" }, "❋"),
      el("h3", {}, doctor.user?.name || "Counsellor"), el("p", {}, doctor.specialization),
      el("p", { class: "muted" }, doctor.slots.length ? "Appointments available" : "No open sessions"),
      link("View profile", "counsellor/" + doctor.id)))) : empty("No counsellors are listed yet."),
    pager("support", pagination)];
}

export async function counsellor(context) {
  const doctor = await context.get("/doctors/" + context.id);
  const title = heading(doctor.user?.name || "Counsellor", doctor.specialization);
  const slots = doctor.slots.toSorted((first, second) => new Date(first.startsAt) - new Date(second.startsAt));
  const slotPicker = el("label", { class: "field" }, "Choose a session",
    el("select", { name: "slotId", required: true }, slots.map((slot) =>
      el("option", { value: slot.id }, dateTime(slot.startsAt)))));
  return [link("Back to counsellors", "support", "text-link"), title,
    doctor.bio && panel(el("h2", {}, "About"), el("p", { class: "preserve" }, doctor.bio)),
    panel(el("h2", {}, "Available sessions"), !slots.length ? empty("There are no open sessions at the moment.")
      : !context.user ? link("Sign in to book a session", "login", "button")
      : context.user.role !== "student" ? empty("Session booking is available to student accounts.")
      : form([slotPicker, field("Note for the counsellor (optional)", "notes", { maxlength: 1000, rows: 3 }, "textarea")],
        "Request session", async (values) => {
          await api("/appointments", { method: "POST", body: { ...values, slotId: Number(values.slotId) } });
          if (!context.signal.aborted) context.go("appointments");
        }))];
}

export async function appointments(context) {
  const title = heading("My appointments");
  if (!context.user) return [title, context.signInCard("Sign in to see your appointments.")];
  const { items, pagination } = await context.get("/appointments?page=" + context.page);
  return [title, link("Find a counsellor", "support"),
    items.length ? el("div", { class: "stack" }, items.map((item) => panel(
      el("h2", {}, context.user.role === "doctor" ? item.student?.name : item.doctor?.user?.name || "Counsellor session"),
      el("p", {}, dateTime(item.date)), el("p", { class: "capitalize muted" }, item.status),
      ["pending", "confirmed"].includes(item.status) && action("Cancel session", async () => {
        if (!confirm("Cancel this session?")) return;
        await api("/appointments/" + item.id + "/status", { method: "PATCH", body: { status: "cancelled" } });
        if (!context.signal.aborted) context.render();
      })))) : empty("You don’t have any appointments yet."), pager("appointments", pagination)];
}

export async function updates(context) {
  const title = heading("Updates");
  if (!context.user) return [title, context.signInCard("Sign in to view your notifications.")];
  const { items, pagination } = await context.get("/notifications?page=" + context.page);
  const read = (path) => async () => {
    await api("/notifications" + path, { method: "PATCH" });
    if (!context.signal.aborted) context.render();
  };
  return [title, items.some((item) => !item.isRead) && action("Mark all as read", read("/read-all")),
    items.length ? el("div", { class: "stack" }, items.map((item) => panel(
      el("p", {}, item.message), el("p", { class: "muted" }, dateTime(item.createdAt)),
      !item.isRead && action("Mark as read", read("/" + item.id + "/read"))))) : empty("You’re all caught up."),
    pager("updates", pagination)];
}

export async function resources(context) {
  const { items, pagination } = await context.get("/resources?page=" + context.page);
  return [heading("Resource library"), link("Guided breathing and meditation", "practice"),
    items.length ? el("div", { class: "card-grid" }, items.map((item) => {
      const url = URL.parse(item.url);
      return panel(el("h2", {}, item.title), el("p", { class: "capitalize muted" }, item.category || item.type),
        ["https:", "http:"].includes(url?.protocol) && el("a", {
          href: url.href, target: "_blank", rel: "noopener noreferrer", class: "button secondary",
        }, "Open " + item.type),
        context.user?.role === "student" && el("details", {}, el("summary", {}, "Leave feedback"),
          form([field("Rating (1–5)", "rating", { type: "number", min: 1, max: 5, required: true }),
            field("Feedback", "comment", { required: true, maxlength: 2000, rows: 3 }, "textarea")],
          "Save feedback", async (values, node) => {
            await api("/resources/" + item.id + "/feedback", { method: "POST", body: values });
            node.querySelector("[role=status]").textContent = "Feedback saved.";
          })));
    })) : empty("No resources have been published yet."), pager("resources", pagination)];
}

export function practice(context) {
  const label = el("p", { class: "practice-label", "aria-live": "polite" }, "Ready when you are");
  const ring = el("div", { class: "breathing-ring", "aria-hidden": "true" });
  const start = el("button", { type: "button", class: "button" }, "Start breathing");
  let timer;
  const stop = () => {
    clearInterval(timer);
    timer = undefined;
    ring.classList.remove("breathing");
  };
  context.signal.addEventListener("abort", stop, { once: true });
  start.addEventListener("click", () => {
    if (timer) {
      stop();
      label.textContent = "Practice paused";
      start.textContent = "Start breathing";
      return;
    }
    start.textContent = "Stop breathing";
    ring.classList.add("breathing");
    label.textContent = "Breathe in gently";
    const started = performance.now();
    timer = setInterval(() => {
      const elapsed = performance.now() - started;
      if (elapsed >= 60_000) {
        stop();
        label.textContent = "Practice complete";
        start.textContent = "Start breathing";
        return;
      }
      const instruction = elapsed % 10_000 < 4000 ? "Breathe in gently" : "Breathe out slowly";
      if (label.textContent !== instruction) label.textContent = instruction;
    }, 250);
  });
  return [heading("Guided practice", "Take a quiet pause at your own pace."),
    panel(el("div", { class: "practice" }, el("h2", {}, "One minute of breathing"), ring, label, start)),
    panel(el("h2", {}, "Mindful pause"), el("ol", {},
      el("li", {}, "Sit comfortably and notice where your body meets the chair or floor."),
      el("li", {}, "Let your breath settle at its natural pace."),
      el("li", {}, "When your attention wanders, gently bring it back to the breath.")))];
}
