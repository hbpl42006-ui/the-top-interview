// Saves the channel's recent videos to src/lib/data/youtube-archive.json.
// The site already picks up the newest 15 videos by itself; this file keeps the
// older ones listed. Run it now and then: npm run sync:youtube
// To add specific older videos: npm run sync:youtube -- VIDEO_ID VIDEO_ID
import { readFile, writeFile } from "node:fs/promises";

const CHANNEL = "https://www.youtube.com/@thetopenterview";
const CHANNEL_ID = "UC6IGLUT5ntCXfUplJ6HgE0w";
const OUTPUT = new URL("../src/lib/data/youtube-archive.json", import.meta.url);
const headers = { "accept-language": "en", "user-agent": "Mozilla/5.0", cookie: "SOCS=CAI" };

async function getText(url) {
  const response = await fetch(url, { headers, signal: AbortSignal.timeout(20000) });
  if (!response.ok) throw new Error(`${response.status} ${url}`);
  return response.text();
}

function duration(totalSeconds) {
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = String(totalSeconds % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
}

/** youtube.com/shorts/ID opens for a Short and redirects for a normal video. */
async function isShortVideo(id) {
  const response = await fetch(`https://www.youtube.com/shorts/${id}`, { method: "HEAD", redirect: "manual", headers });
  return response.status === 200;
}

/** Returns null for videos that are private, upcoming, not embeddable or from another channel. */
async function readVideo(id) {
  const html = await getText(`https://www.youtube.com/watch?v=${id}`);
  const json = html.match(/ytInitialPlayerResponse\s*=\s*(\{.+?\});(?:var |<\/script>)/s)?.[1];
  if (!json) throw new Error(`No player data for ${id}`);
  const player = JSON.parse(json);
  const details = player.videoDetails;
  const info = player.microformat?.playerMicroformatRenderer;
  if (!details || !info?.publishDate) throw new Error(`${player.playabilityStatus?.status}: no details for ${id}`);
  const seconds = Number(details.lengthSeconds);
  if (details.channelId !== CHANNEL_ID || !seconds || info.isUnlisted || player.playabilityStatus?.playableInEmbed === false) return null;
  return {
    id,
    title: details.title.trim(),
    description: (details.shortDescription ?? "").replace(/\s+/g, " ").trim().slice(0, 300),
    publishedAt: new Date(info.publishDate).toISOString(),
    duration: duration(seconds),
    isShort: await isShortVideo(id),
  };
}

function decodeXml(text) {
  return text.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, "&");
}

/** Public feeds hold 15 videos each: newest videos, Shorts and live streams, then most popular. */
async function readFeed(prefix) {
  const xml = await getText(`https://www.youtube.com/feeds/videos.xml?playlist_id=${prefix}${CHANNEL_ID.slice(2)}`);
  return xml.split("<entry>").slice(1).map((entry) => {
    const tag = (name) => decodeXml(entry.match(new RegExp(`<${name}>([^<]*)</${name}>`))?.[1] ?? "");
    return {
      id: tag("yt:videoId"),
      title: tag("title").trim(),
      description: tag("media:description").replace(/\s+/g, " ").trim().slice(0, 300),
      publishedAt: new Date(tag("published")).toISOString(),
      duration: "",
      isShort: /<link[^>]*\/shorts\//.test(entry),
    };
  });
}

const saved = new Map(JSON.parse(await readFile(OUTPUT, "utf8").catch(() => "[]")).map((video) => [video.id, video]));
for (const prefix of ["UULF", "UUSH", "UULV", "UULP", "UUPS", "UUPV"]) {
  try {
    const videos = await readFeed(prefix);
    for (const video of videos) if (!saved.has(video.id)) saved.set(video.id, video);
    console.log(`Feed ${prefix}: ${videos.length}`);
  } catch (error) {
    console.log(`Feed ${prefix}: ${error.message}`);
  }
}

const found = new Set(process.argv.slice(2));
for (const tab of ["videos", "streams", "shorts"]) {
  const html = await getText(`${CHANNEL}/${tab}`);
  for (const [, id] of html.matchAll(/"videoId":"([\w-]{11})"/g)) found.add(id);
}

const queue = [...found].filter((id) => !saved.has(id));
let added = 0;
let skipped = 0;
const failed = [];
// One at a time with a pause: YouTube blocks faster requests with a 429.
for (const id of queue) {
  try {
    const video = await readVideo(id);
    if (video) {
      saved.set(video.id, video);
      added++;
    } else skipped++;
  } catch (error) {
    failed.push(error.message);
    if (error.message.startsWith("429")) {
      console.log("YouTube asked us to slow down. Saved what we have; run this again later for the rest.");
      break;
    }
  }
  await new Promise((resolve) => setTimeout(resolve, 1500));
}

const videos = [...saved.values()].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
await writeFile(OUTPUT, `${JSON.stringify(videos, null, 2)}\n`);
console.log(`Added ${added}, skipped ${skipped}, failed ${failed.length}, total ${videos.length}`);
if (failed.length) console.log(failed.slice(0, 5).join("\n"));
