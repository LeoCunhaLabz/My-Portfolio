import type { Post } from "../src/content/blog/index.ts";
import { siteUrl } from "../src/content/site.ts";

// The email that tells newsletter subscribers about new posts (#6). It looks like
// the confirmation email (Brevo template 3): a white card on grey, Arial, green
// links. Brevo replaces {{ unsubscribe }} with each reader's own unsubscribe link.

export type AnnouncementEmail = {
  subject: string;
  previewText: string;
  html: string;
};

const green = "#047857";
const text = "#18181b";
const muted = "#71717a";

// Brevo reads {{ }} and {% %} as template tags, so braces from a title or a
// summary are escaped along with the HTML characters.
const escapeHtml = (value: string) =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
    .replace(/{/g, "&#123;")
    .replace(/}/g, "&#125;");

export const postUrl = (post: Post) => `${siteUrl}/blog/${post.slug}`;

const longDate = (date: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });

const paragraph = (html: string, margin = "0 0 16px") => `<p style="margin:${margin};">${html}</p>`;

const button = (href: string, label: string) =>
  [
    '<table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:24px 0;">',
    `<tr><td style="border-radius:10px;background-color:${green};">`,
    `<a href="${href}" style="display:inline-block;padding:14px 24px;font-family:Arial,Helvetica,sans-serif;font-size:16px;font-weight:bold;color:#ffffff;text-decoration:none;border-radius:10px;">${label}</a>`,
    "</td></tr>",
    "</table>",
  ].join("\n");

// One post: its title, summary and a button. Several: each with its date and a link.
function postsHtml(posts: Post[]) {
  if (posts.length === 1) {
    const [post] = posts;
    return [
      `<h1 style="margin:0 0 12px;font-size:22px;line-height:1.3;"><a href="${postUrl(post)}" style="color:${text};text-decoration:none;">${escapeHtml(post.title)}</a></h1>`,
      paragraph(escapeHtml(post.summary), "0"),
      button(postUrl(post), "Read the post"),
    ].join("\n");
  }
  return posts
    .map((post) =>
      [
        `<h2 style="margin:24px 0 4px;font-size:19px;line-height:1.3;"><a href="${postUrl(post)}" style="color:${text};text-decoration:none;">${escapeHtml(post.title)}</a></h2>`,
        paragraph(longDate(post.publishedAt), `0 0 8px;font-size:14px;color:${muted}`),
        paragraph(escapeHtml(post.summary), "0 0 8px"),
        paragraph(`<a href="${postUrl(post)}" style="color:${green};font-weight:bold;">Read the post &rarr;</a>`, "0 0 8px"),
      ].join("\n"),
    )
    .join("\n");
}

// Posts come newest first, as in src/content/blog/index.ts. The subject, preview
// text and opening line can be set for an email about several posts; for one post
// they follow the post.
export function buildAnnouncementEmail(
  posts: Post[],
  options: { subject?: string; previewText?: string; intro?: string } = {},
): AnnouncementEmail {
  if (posts.length === 0) throw new Error("An announcement needs at least one post.");
  const single = posts.length === 1;
  const subject = options.subject ?? (single ? `New post: ${posts[0].title}` : "New posts on my blog");
  const previewText = options.previewText ?? (single ? posts[0].summary : posts.map((post) => post.title).join(" · "));
  const intro = options.intro ?? (single ? "I just published a new post on my blog:" : "Here are the latest posts on my blog:");

  const html = [
    "<!DOCTYPE html>",
    '<html lang="en">',
    "<head>",
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    `<title>${escapeHtml(subject)}</title>`,
    "</head>",
    '<body style="margin:0;padding:0;background-color:#f4f4f5;">',
    `<span style="display:none;font-size:1px;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;mso-hide:all;">${escapeHtml(previewText)}</span>`,
    '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#f4f4f5;">',
    '<tr><td align="center" style="padding:32px 16px;">',
    '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:560px;background-color:#ffffff;border-radius:12px;">',
    `<tr><td style="padding:32px;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.6;color:${text};">`,
    paragraph("Hi!"),
    paragraph(escapeHtml(intro), single ? "0 0 20px" : "0"),
    postsHtml(posts),
    paragraph(
      `Thanks for reading,<br>Leonardo Cunha<br><a href="${siteUrl}" style="color:${green};">leonardo-cunha.com</a>`,
      single ? "0" : "24px 0 0",
    ),
    "</td></tr>",
    "</table>",
    `<p style="max-width:560px;margin:16px auto 0;font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.5;color:${muted};">`,
    `You get this email because you signed up for new posts on leonardo-cunha.com. <a href="{{ unsubscribe }}" style="color:${muted};">Unsubscribe</a>`,
    "</p>",
    "</td></tr>",
    "</table>",
    "</body>",
    "</html>",
  ].join("\n");

  return { subject, previewText, html };
}
