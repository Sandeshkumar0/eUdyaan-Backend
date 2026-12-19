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
  return el("div", { class: "byline" }, el("span", { class: "quick-icon", "aria-hidden": "true" }, "✿"),
    el("div", {}, el("strong", {}, item.authorName), el("small", {}, dateTime(item.createdAt))));
}

export async function community(context) {
  const { items, pagination } = await context.get("/discussion?page=" + context.page);
  return [heading("Community", "Share what’s on your mind and hear from other students."),
    context.user ? panel(el("h2", {}, "Write a post"),
      write(context, "What would you like to share?", "/discussion", "Publish post", 5000,
        (result) => context.go("post/" + result.id))) : context.signInCard("Sign in to post, like, or reply."),
    items.length ? el("div", { class: "stack" }, items.map((item) => panel(author(item),
      el("p", { class: "preserve" }, item.text),
      el("p", { class: "muted" }, item.likeCount + " likes · " + item.comments.length + " comments"),
      link("Open conversation", "post/" + item.id)))) : empty("There are no posts yet."),
    pager("community", pagination)];
}

export async function post(context) {
  const url = "/discussion/" + context.id;
  const item = await context.get(url);
  const likeCount = el("p", { class: "muted" }, item.likeCount + " likes");
  return [link("Back to community", "community", "text-link"), heading("Conversation"),
    panel(author(item), el("p", { class: "preserve" }, item.text), likeCount,
      context.user && action("Toggle like", async () => {
        const result = await api(url + "/like", { method: "POST" });
        likeCount.textContent = result.likeCount + " likes" + (result.liked ? " · You liked this" : "");
      })),
    panel(el("h2", {}, "Comments"),
      item.comments.length ? item.comments.map((comment) => el("article", { class: "thread" },
        author(comment), el("p", { class: "preserve" }, comment.text),
        comment.replies.map((reply) => el("div", { class: "reply" },
          author(reply), el("p", { class: "preserve" }, reply.text))),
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
  if (!context.user) return [title, context.signInCard("Sign in to chat with ManSathi.")];
  const { items, pagination, botEnabled } = await context.get("/chat/bot?page=" + context.page);
  const conversation = el("div", { class: "conversation", "aria-live": "polite" },
    items.length ? items.map(bubble) : botEnabled && empty("Start by sharing what’s on your mind."));
  return [title, panel(conversation, pager("chat", pagination, "Newer messages", "Older messages"),
    !botEnabled && empty("Automated chat is currently unavailable."),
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
