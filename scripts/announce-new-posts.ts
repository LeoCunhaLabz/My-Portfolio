import { publishedPosts, type Post } from "../src/content/blog/index.ts";
import { buildAnnouncementEmail, postUrl } from "./announcement-email.ts";

// Emails each new blog post to the newsletter list (#6). GitHub Actions runs it
// after every successful production deployment (.github/workflows/announce-new-posts.yml).
//
// A post is due when it was published on or after ANNOUNCE_FROM, at most
// MAX_AGE_DAYS ago, is not marked `announce: false`, and Brevo has no campaign for
// it yet. Each campaign name holds the marker "[post:<slug>]", and any campaign with
// the marker counts, whatever its status, so a post is never sent twice. A draft
// with the marker, left by a run that stopped before sending, is sent instead of
// creating another one.
//
// Run it with DRY_RUN=true to only list what it would send.

// Posts before this date were announced by hand.
const ANNOUNCE_FROM = "2026-12-17";
// An old post that comes back (unpublished and published again) is not sent again.
const MAX_AGE_DAYS = 14;

const brevoApi = "https://api.brevo.com/v3";
const dryRun = process.env.DRY_RUN === "true";

type Campaign = { id: number; name: string; status: string };

const marker = (post: Post) => `[post:${post.slug}]`;
// Brevo caps campaign names at 128 characters, so the marker goes first.
const campaignName = (post: Post) => `${marker(post)} ${post.title}`.slice(0, 128);

function duePosts(today: Date) {
  return publishedPosts.filter((post) => {
    const ageInDays = (today.getTime() - Date.parse(`${post.publishedAt}T00:00:00Z`)) / 86_400_000;
    return post.announce !== false && post.publishedAt >= ANNOUNCE_FROM && ageInDays <= MAX_AGE_DAYS;
  });
}

async function brevo<T>(apiKey: string, path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const response = await fetch(`${brevoApi}${path}`, {
    method: init.method ?? "GET",
    headers: { "api-key": apiKey, accept: "application/json", "content-type": "application/json" },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) {
    const { code, message } = await response.json().catch(() => ({}));
    throw new Error(`Brevo ${init.method ?? "GET"} ${path.split("?")[0]} answered ${response.status} ${code ?? ""} ${message ?? ""}`);
  }
  return (response.status === 204 ? undefined : await response.json()) as T;
}

async function listCampaigns(apiKey: string) {
  const campaigns: Campaign[] = [];
  const limit = 50;
  for (let offset = 0; ; offset += limit) {
    const page = await brevo<{ campaigns?: Campaign[] }>(
      apiKey,
      `/emailCampaigns?type=classic&limit=${limit}&offset=${offset}&sort=desc&excludeHtmlContent=true`,
    );
    const found = page.campaigns ?? [];
    campaigns.push(...found.map(({ id, name, status }) => ({ id, name, status })));
    if (found.length < limit) return campaigns;
  }
}

// Vercel reports the deployment as soon as it is ready; give the domain a few
// minutes to serve it before sending people there.
async function waitUntilLive(url: string) {
  for (let attempt = 1; attempt <= 10; attempt++) {
    const response = await fetch(url, { signal: AbortSignal.timeout(20_000) }).catch(() => undefined);
    if (response?.status === 200) return true;
    console.log(`${url} answered ${response?.status ?? "nothing"}; trying again in 30 s.`);
    await new Promise((resolve) => setTimeout(resolve, 30_000));
  }
  return false;
}

async function main() {
  const due = duePosts(new Date());
  if (due.length === 0) {
    console.log(`No post published since ${ANNOUNCE_FROM} in the last ${MAX_AGE_DAYS} days. Nothing to send.`);
    return;
  }

  const apiKey = process.env.BREVO_API_KEY;
  const listId = Number(process.env.BREVO_LIST_ID);
  const senderId = Number(process.env.BREVO_SENDER_ID);
  if (!apiKey) throw new Error("BREVO_API_KEY is not set. Add it as a repository secret (see the Newsletter section of the README).");
  if (!Number.isInteger(listId) || !Number.isInteger(senderId)) throw new Error("BREVO_LIST_ID and BREVO_SENDER_ID must be numbers.");

  const campaigns = await listCampaigns(apiKey);
  let failures = 0;

  for (const post of due) {
    const existing = campaigns.filter((campaign) => campaign.name.includes(marker(post)));
    const done = existing.find((campaign) => campaign.status !== "draft");
    const draft = existing.find((campaign) => campaign.status === "draft");
    if (done) {
      console.log(`${post.slug}: already announced (campaign ${done.id}, ${done.status}).`);
      continue;
    }
    if (dryRun) {
      console.log(`${post.slug}: would ${draft ? `send the draft campaign ${draft.id}` : "create a campaign and send it"} to list ${listId}.`);
      continue;
    }

    try {
      if (!(await waitUntilLive(postUrl(post)))) throw new Error(`${postUrl(post)} is not live yet`);
      let campaignId = draft?.id;
      if (campaignId === undefined) {
        const email = buildAnnouncementEmail([post]);
        const created = await brevo<{ id: number }>(apiKey, "/emailCampaigns", {
          method: "POST",
          body: {
            name: campaignName(post),
            subject: email.subject,
            previewText: email.previewText,
            htmlContent: email.html,
            sender: { id: senderId, name: "Leonardo Cunha" },
            recipients: { listIds: [listId] },
          },
        });
        campaignId = created.id;
      }
      await brevo(apiKey, `/emailCampaigns/${campaignId}/sendNow`, { method: "POST" });
      console.log(`::notice::${post.slug}: campaign ${campaignId} sent to list ${listId}.`);
    } catch (error) {
      failures++;
      console.log(`::error::${post.slug}: not sent. ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  if (failures > 0) process.exitCode = 1;
}

main().catch((error) => {
  console.log(`::error::${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
});
