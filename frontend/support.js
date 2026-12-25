import { api } from "./api.js";
import { action, dateTime, el, empty, field, form, heading, link, pager, panel } from "./ui.js";

function filterForm(context, route, options) {
  const filters = form(options, "Apply filters", (values) => {
    const query = new URLSearchParams(Object.entries(values).map(([key, value]) => [key, value.trim()])
      .filter(([, value]) => value));
    context.go(route + (query.size ? "?" + query : ""));
  });
  filters.classList.add("inline-filters");
  return el("div", { class: "toolbar" }, filters,
    context.filters.size > 0 && link("Clear filters", route, "text-link"));
}

export async function support(context) {
  const query = new URLSearchParams({ page: context.page });
  for (const key of ["q", "specialization"]) {
    if (context.filters.has(key)) query.set(key, context.filters.get(key));
  }
  const { items, pagination } = await context.get("/doctors?" + query);
  return [heading("Counsellors", "Browse profiles and see available sessions."),
    filterForm(context, "counsellors", [
      field("Name", "q", { type: "search", maxlength: 120, value: query.get("q") || "" }),
      field("Specialization", "specialization", { maxlength: 120, value: query.get("specialization") || "" }),
    ]),
    items.length ? el("div", { class: "card-grid" }, items.map((doctor) => panel(
      el("h2", {}, doctor.user?.name || "Counsellor"), el("p", {}, doctor.specialization),
      el("p", { class: "muted" }, doctor.slots.length ? "Appointments available" : "No open sessions"),
      link("View profile", "counsellor/" + doctor.id)))) : empty("No counsellors match this view."),
    pager("counsellors", pagination, "Previous", "Next", context.filters)];
}

export async function counsellor(context) {
  const doctor = await context.get("/doctors/" + context.id);
  const slots = doctor.slots.toSorted((first, second) => new Date(first.startsAt) - new Date(second.startsAt));
  const view = el("div", { class: "stack" });
  const firstStep = () => {
    view.replaceChildren(
      !slots.length ? empty("There are no open sessions at the moment.")
        : !context.user ? link("Sign in to book a session", "login", "button")
        : context.user.role !== "student" ? empty("Session booking is available to student accounts.")
        : form([
          el("label", { class: "field" }, "Choose a session",
            el("select", { name: "slotId", required: true }, slots.map((slot) =>
              el("option", { value: slot.id }, dateTime(slot.startsAt))))),
          field("Note for the counsellor (optional)", "notes", { maxlength: 1000, rows: 3 }, "textarea"),
        ], "Review request", (values) => {
          const slot = slots.find((item) => item.id === Number(values.slotId));
          const draft = view.firstChild;
          const title = el("h3", { tabindex: -1 }, "Review your request");
          view.replaceChildren(title, el("p", {}, dateTime(slot.startsAt)),
            values.notes && el("p", { class: "preserve" }, values.notes),
            form([], "Request session", async () => {
              await api("/appointments", { method: "POST", body: { notes: values.notes, slotId: slot.id } });
              if (context.signal.aborted) return;
              const confirmation = el("h3", { tabindex: -1 }, "Request sent");
              view.replaceChildren(confirmation, el("p", {}, "Your request is pending confirmation."),
                link("My appointments", "appointments"));
              confirmation.focus();
            }), action("Edit request", () => {
              view.replaceChildren(draft);
              draft.querySelector("select").focus();
            }), action("Refresh availability", context.render));
          title.focus();
        }));
  };
  firstStep();
  return [link("Back to counsellors", "counsellors", "text-link"),
    heading(doctor.user?.name || "Counsellor", doctor.specialization),
    (doctor.bio || doctor.experience != null) && panel(el("h2", {}, "About"),
      doctor.experience != null && el("p", {}, doctor.experience + " years of experience"),
      doctor.bio && el("p", { class: "preserve" }, doctor.bio)),
    panel(el("h2", {}, "Available sessions"), view)];
}

export async function appointments(context) {
  const title = heading("My appointments");
  if (!context.user) return [title, context.signInCard("Sign in to see your appointments.")];
  const { items, pagination } = await context.get("/appointments?page=" + context.page);
  return [title, link("Find a counsellor", "counsellors"),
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
  const query = new URLSearchParams({ page: context.page });
  for (const key of ["q", "type", "category"]) {
    if (context.filters.has(key)) query.set(key, context.filters.get(key));
  }
  const { items, pagination } = await context.get("/resources?" + query);
  return [heading("Resource library"),
    filterForm(context, "resources", [
      field("Search titles", "q", { type: "search", maxlength: 120, value: query.get("q") || "" }),
      field("Category", "category", { maxlength: 100, value: query.get("category") || "" }),
      el("label", { class: "field" }, "Format", el("select", { name: "type" },
        [["", "All formats"], ["article", "Articles"], ["audio", "Audio"], ["video", "Videos"]]
          .map(([value, name]) => el("option", { value, selected: query.get("type") === value }, name)))),
    ]), link("Guided breathing and meditation", "practice"),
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
    })) : empty("No resources match this view."), pager("resources", pagination, "Previous", "Next", context.filters)];
}

export function practice(context) {
  const label = el("p", { class: "practice-label", "aria-live": "polite" }, "Ready when you are");
  const ring = el("div", { class: "breathing-ring", "aria-hidden": "true" });
  const start = el("button", { type: "button", class: "button" }, "Start breathing");
  const reset = el("button", { type: "button", class: "button secondary", disabled: true }, "Stop");
  const duration = el("select", {}, [1, 2, 3].map((value) => el("option", { value },
    value === 1 ? "1 minute" : value + " minutes")));
  let timer;
  let elapsed = 0;
  let started;
  const pause = () => {
    clearInterval(timer);
    timer = undefined;
    ring.classList.remove("breathing");
  };
  const stop = (message) => {
    pause();
    elapsed = 0;
    duration.disabled = false;
    reset.disabled = true;
    start.textContent = "Start breathing";
    label.textContent = message;
  };
  const tick = () => {
    const progress = elapsed + performance.now() - started;
    if (progress >= Number(duration.value) * 60_000) {
      stop("Practice complete");
      return;
    }
    const instruction = progress % 10_000 < 4000 ? "Breathe in gently" : "Breathe out slowly";
    if (label.textContent !== instruction) label.textContent = instruction;
  };
  context.signal.addEventListener("abort", pause, { once: true });
  reset.addEventListener("click", () => {
    stop("Practice stopped");
    start.focus();
  });
  start.addEventListener("click", () => {
    if (timer) {
      elapsed += performance.now() - started;
      pause();
      label.textContent = "Practice paused";
      start.textContent = "Resume breathing";
      return;
    }
    duration.disabled = true;
    reset.disabled = false;
    start.textContent = "Pause breathing";
    ring.classList.add("breathing");
    const animation = ring.getAnimations()[0];
    if (animation) animation.currentTime = elapsed;
    started = performance.now();
    timer = setInterval(tick, 250);
    tick();
  });
  return [heading("Guided practice", "Take a quiet pause at your own pace."),
    panel(el("div", { class: "practice" }, el("h2", {}, "Guided breathing"),
      el("label", { class: "field" }, "Duration", duration), ring, label,
      el("div", { class: "toolbar practice-controls" }, start, reset))),
    panel(el("h2", {}, "Mindful pause"), el("ol", {},
      el("li", {}, "Sit comfortably and notice where your body meets the chair or floor."),
      el("li", {}, "Let your breath settle at its natural pace."),
      el("li", {}, "When your attention wanders, gently bring it back to the breath.")))];
}
