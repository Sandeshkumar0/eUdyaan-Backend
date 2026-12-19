export function el(tag, attributes = {}, ...children) {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) {
    if (value !== false && value != null) node.setAttribute(name, value === true ? "" : value);
  }
  for (const child of children.flat(Infinity)) {
    if (child != null && child !== false) node.append(child);
  }
  return node;
}

export const heading = (title, description) => el("header", { class: "page-heading" },
  el("h1", {}, title), description && el("p", {}, description));
export const panel = (...children) => el("section", { class: "panel" }, children);
export const link = (title, route, style = "button secondary") =>
  el("a", { class: style, href: "#" + route }, title);
export const empty = (message) => el("p", { class: "empty" }, message);
export const dateTime = (date) => new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium", timeStyle: "short",
}).format(new Date(date));
export const shortDate = (date) => new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
}).format(new Date(date));

export function field(label, name, attributes = {}, tag = "input") {
  return el("label", { class: "field" }, el("span", {}, label), el(tag, { name, ...attributes }));
}

function withFeedback(container, button, event, action) {
  const status = el("p", { class: "status", role: "status" });
  container.append(status);
  container.addEventListener(event, async (e) => {
    e.preventDefault();
    button.disabled = true;
    status.textContent = "";
    try {
      await action();
    } catch (error) {
      status.textContent = error.message;
    } finally {
      button.disabled = false;
    }
  });
  return container;
}

export function form(fields, label, action) {
  const button = el("button", { type: "submit", class: "button" }, label);
  const node = el("form", {}, fields, button);
  return withFeedback(node, button, "submit", () => action(Object.fromEntries(new FormData(node)), node));
}

export function action(label, handler, className = "button secondary") {
  const button = el("button", { type: "submit", class: className }, label);
  return withFeedback(el("form", { class: "inline-action" }, button), button, "submit", handler);
}

export function pager(route, pagination, labelPrevious = "Previous", labelNext = "Next", filters) {
  const { page, totalPages } = pagination;
  if (totalPages < 2) return null;
  const suffix = filters?.size ? "?" + filters : "";
  return el("nav", { class: "pager", "aria-label": "Pages" },
    page > 1 && link(labelPrevious, route + "/" + (page - 1) + suffix),
    el("span", {}, `Page ${page} of ${totalPages}`),
    page < totalPages && link(labelNext, route + "/" + (page + 1) + suffix));
}
