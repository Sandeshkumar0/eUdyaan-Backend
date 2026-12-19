import { api } from "./api.js";
import { action, dateTime, el, empty, field, form, heading, link, pager, panel } from "./ui.js";

function write(context, title, url, label, max, onSaved) {
  return form([
    field(title, "text", { required: true, maxlength: max, rows: 3 }, "textarea"),
    el("label", { class: "checkbox" }, el("input", {
      type: "checkbox", name: "anonymous", checked: context.anonymous,
    }), "Post anonymously"),
  ], label, async (values) => {
    const result = await api(url, { method: "POST", body: { text: values.text, anonymous: Boolean(values.anonymous) } });
    if (!context.signal.aborted) onSaved(result);
  });
}

function author(item) {
  return el("div", { class: "byline" },
    el("div", {}, el("strong", {}, item.authorName), el("small", {}, dateTime(item.createdAt))));
}

export async function community(context) {
  const search = context.filters.get("q") || "";
  const query = new URLSearchParams({ page: context.page, q: search });
  const { items, pagination } = await context.get("/discussion?" + query);
  return [heading("Community", "Share what’s on your mind and hear from other students."),
    link("Community guidelines", "guidelines", "text-link"),
    form([field("Search discussions", "q", { type: "search", maxlength: 120, value: search })],
      "Search", ({ q }) => context.go("community" + (q.trim() ? "?q=" + encodeURIComponent(q.trim()) : ""))),
    search && link("Clear search", "community", "text-link"),
    context.user ? panel(el("h2", {}, "Write a post"),
      write(context, "What would you like to share?", "/discussion", "Publish post", 5000,
        (result) => context.go("post/" + result.id))) : context.signInCard("Sign in to post, like, or reply."),
    items.length ? el("div", { class: "stack" }, items.map((item) => panel(author(item),
      el("p", { class: "preserve" }, item.text),
      el("p", { class: "muted" }, item.likeCount + " likes · " + item.comments.length + " comments"),
      link("Open conversation", "post/" + item.id)))) : empty(search ? "No discussions match your search." : "There are no posts yet."),
    pager("community", pagination, "Previous", "Next", context.filters)];
}

function manage(context, item, url, label, afterDelete) {
  const controls = [
    item.canEdit && el("details", {}, el("summary", {}, "Edit " + label),
      form([field("Edit " + label, "text", { required: true, rows: 3, maxlength: label === "post" ? 5000 : 3000 }, "textarea")],
        "Save changes", async (values) => {
          await api(url, { method: "PUT", body: values });
          if (!context.signal.aborted) context.render();
        })),
    item.canDelete && action("Delete " + label, async () => {
      if (!confirm("Delete this " + label + "?")) return;
      await api(url, { method: "DELETE" });
      if (!context.signal.aborted) afterDelete();
    }),
  ];
  if (item.canEdit) controls[0].querySelector("textarea").value = item.text;
  return controls;
}

export async function post(context) {
  const url = "/discussion/" + context.id;
  const item = await context.get(url);
  const likeCount = el("p", { class: "muted" }, item.likeCount + " likes");
  return [link("Back to community", "community", "text-link"), heading("Conversation"),
    panel(author(item), el("p", { class: "preserve" }, item.text), likeCount, manage(context, item, url, "post", () => context.go("community")),
      context.user && action("Toggle like", async () => {
        const result = await api(url + "/like", { method: "POST" });
        likeCount.textContent = result.likeCount + " likes" + (result.liked ? " · You liked this" : "");
      })),
    panel(el("h2", {}, "Comments"),
      item.comments.length ? item.comments.map((comment) => el("article", { class: "thread" },
        author(comment), el("p", { class: "preserve" }, comment.text),
        manage(context, comment, url + "/comments/" + comment.id, "comment", context.render),
        comment.replies.map((reply) => el("div", { class: "reply" },
          author(reply), el("p", { class: "preserve" }, reply.text),
          manage(context, reply, url + "/comments/" + comment.id + "/replies/" + reply.id, "reply", context.render))),
        context.user && el("details", {}, el("summary", {}, "Reply"),
          write(context, "Your reply", url + "/comments/" + comment.id + "/replies", "Send reply", 3000, context.render))))
        : empty("There are no comments yet."),
      context.user ? write(context, "Your comment", url + "/comments", "Send comment", 3000, context.render)
        : link("Sign in to reply", "login", "button"))];
}

function bubble(item) {
  return el("article", { class: "bubble " + (item.type === "bot" ? "bot" : "mine") },
    el("strong", {}, item.type === "bot" ? "ManSathi" : "You"), el("p", { class: "preserve" }, item.message));
}

export async function chat(context) {
  const title = heading("ManSathi", "Messages are saved to your account. Replies are automated and nobody monitors this chat for emergencies. If you’re in immediate danger, contact local emergency services.");
  if (!context.user) return [title, link("Urgent help", "urgent"), context.signInCard("Sign in to chat with ManSathi.")];
  const { items, pagination, botEnabled } = await context.get("/chat/bot?page=" + context.page);
  const conversation = el("div", { class: "conversation", "aria-live": "polite" },
    items.length ? items.map(bubble) : botEnabled && empty("Start by sharing what’s on your mind."));
  const starter = ["I feel overwhelmed with exams", "I’m finding it hard to sleep", "Help me find a counsellor"];
  return [title, link("Urgent help", "urgent", "text-link"), panel(conversation, pager("chat", pagination, "Newer messages", "Older messages"),
    !botEnabled && empty("Automated chat is currently unavailable."),
    botEnabled && context.page === 1 && !items.length && el("div", { class: "toolbar" },
      starter.map((prompt) => {
        const button = el("button", { type: "button", class: "button secondary" }, prompt);
        button.addEventListener("click", () => {
          const input = button.closest(".panel").querySelector("textarea");
          input.value = prompt;
          input.focus();
        });
        return button;
      })),
    botEnabled && context.page === 1 && form([
      field("Your message", "message", { required: true, maxlength: 2000, rows: 3 }, "textarea"),
    ], "Send message", async (values, node) => {
      const { newMessage, botMessage } = await api("/chat", { method: "POST", body: values });
      conversation.querySelector(".empty")?.remove();
      conversation.append(bubble(newMessage));
      if (botMessage) conversation.append(bubble(botMessage));
      node.reset();
      if (!context.signal.aborted) conversation.lastElementChild.scrollIntoView({ block: "nearest" });
    }))];
}
