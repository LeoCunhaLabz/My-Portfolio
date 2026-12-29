// The same fields feed the list on /blog, the latest posts on the home page, the
// top of each post, its metadata, the RSS feed and the sitemap. The text of each
// post lives in `<slug>.mdx` next to this file.

export type Post = {
  // The URL, /blog/<slug>. Never change it once the post is published.
  slug: string;
  title: string;
  // One or two sentences, used in the lists and as the page description for
  // search engines and link previews.
  summary: string;
  // Dates as YYYY-MM-DD. Set updatedAt only for changes readers should know about.
  publishedAt: string;
  updatedAt?: string;
  tags: string[];
  // A 1200×630 image in public/ for link previews. Without one, the site's image is used.
  socialImage?: { src: string; alt: string };
  status: "draft" | "published";
  // Set to false to publish the post without emailing the newsletter list. See the
  // Newsletter section of the README.
  announce?: boolean;
};

const allPosts: Post[] = [
  {
    slug: "pareto-front-vs-weighted-score",
    title: "One weighted score or a Pareto front? Show the trade-offs, don't hide them",
    summary:
      "Treating sewage costs money; skipping it hurts the river. Why the river simulator I built returns a Pareto front instead of one weighted score.",
    publishedAt: "2026-12-28",
    tags: ["Pareto front", "Trade-offs", "Multi-objective optimization", "Python"],
    status: "published",
  },
  {
    slug: "vetting-claude-code-skills",
    title: "Third-party Claude Code skills are dependencies. Here's how I vet them",
    summary:
      "A Claude Code skill's text becomes my agent's instructions, so I treat third-party skills like dependencies: pinned, read before each update, never edited.",
    publishedAt: "2026-12-21",
    tags: ["Claude Code", "Agent skills", "Dependencies", "ONYX"],
    status: "published",
  },
  {
    slug: "one-job-per-step",
    title: "One AI prompt can write the article. Why use a chain of steps?",
    summary:
      "Why I split an LLM article pipeline into small steps (prompt chaining) with a final review, why that isn't an AI agent, and what it cost.",
    publishedAt: "2026-12-17",
    tags: ["LLM", "Prompt chaining", "AI agents", "AI pipelines"],
    status: "published",
  },
  {
    slug: "design-sync-for-the-worst-device",
    title: "Design sync for the worst device, not the typical one",
    summary:
      "My app deleted data that nobody deleted. How I replaced the sync design in ONYX with last-write-wins and tombstones, and the trade-off I accepted.",
    publishedAt: "2026-12-11",
    tags: ["Offline-first", "Sync", "Last-write-wins", "ONYX"],
    status: "published",
  },
  {
    slug: "a-retry-is-only-safe-if-it-can-run-twice",
    title: "A retry is only safe if it can run twice",
    summary:
      "A frozen checkout page shows why a retry is risky. An LLM pipeline I built published some articles twice until idempotency made every step safe to repeat.",
    publishedAt: "2026-12-03",
    tags: ["Reliability", "Idempotency", "Integrations", "LLM"],
    status: "published",
  },
  // A reference for every format a post can use. It stays a draft, so it only shows
  // in `next dev` and on preview deployments.
  {
    slug: "placeholder-post",
    title: "Placeholder: how a post looks on this site",
    summary:
      "A placeholder that shows every format a post can use: headings, lists, code, tables, quotes and images.",
    publishedAt: "2026-10-22",
    tags: ["Placeholder", "Formatting"],
    status: "draft",
  },
];

// Fail the build on a malformed entry instead of publishing a broken page.
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const datePattern = /^\d{4}-\d{2}-\d{2}$/;
const seen = new Set<string>();
for (const post of allPosts) {
  if (!slugPattern.test(post.slug)) throw new Error(`Blog post "${post.slug}": use lowercase words and hyphens in the slug.`);
  if (seen.has(post.slug)) throw new Error(`Blog post "${post.slug}": the slug is used twice.`);
  seen.add(post.slug);
  for (const date of [post.publishedAt, post.updatedAt]) {
    if (date !== undefined && (!datePattern.test(date) || Number.isNaN(Date.parse(date)))) {
      throw new Error(`Blog post "${post.slug}": "${date}" is not a YYYY-MM-DD date.`);
    }
  }
}

// Drafts show up while writing (`next dev`) and on Vercel preview deployments, so a
// pull request's preview shows the post before it is published. Production, CI and
// a local `next build` leave them out.
const showDrafts = process.env.NODE_ENV === "development" || process.env.VERCEL_ENV === "preview";

// Posts that have a page in this build, newest first.
export const posts = allPosts
  .filter((post) => post.status === "published" || showDrafts)
  .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));

// The RSS feed and the sitemap only list published posts, even on previews.
export const publishedPosts = posts.filter((post) => post.status === "published");

export function getPost(slug: string): Post | undefined {
  return posts.find((post) => post.slug === slug);
}
