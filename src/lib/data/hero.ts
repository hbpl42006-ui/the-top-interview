import { cache } from "react";
import { areaByName, HOME_STATE } from "@/lib/areas";
import { getLatestGroundReports } from "@/lib/data/groundReports";
import { getLatestInterviews } from "@/lib/data/interviews";
import { getFeaturedNews, getLatestNews } from "@/lib/data/news";
import { getPodcastVideos } from "@/lib/data/videos";
import type { GroundReport, Interview, NewsArticle, Video } from "@/lib/types";

const FRESH_MS = 48 * 60 * 60 * 1000;
const SMALL_STORIES = 3;
const LOCAL_SMALL_STORIES = 2;

export interface Hero {
  lead?: NewsArticle;
  small: NewsArticle[];
  groundReport?: GroundReport;
  /** The newer of the last interview and the last podcast. */
  interview?: Interview;
  podcast?: Video;
  /** Addresses of everything above, so the sections below leave them out. */
  shown: Set<string>;
}

const isLocal = (story: NewsArticle) => Boolean(areaByName(story.city));

/** The editor's choice first. Otherwise the newest story of the last 48 hours: from the district, then the state, then anywhere. */
function chooseLead(chosen: NewsArticle[], latest: NewsArticle[]): NewsArticle | undefined {
  if (chosen[0]) return chosen[0];
  const fresh = latest.filter((story) => Date.now() - new Date(story.publishedAt).getTime() < FRESH_MS);
  return fresh.find(isLocal) ?? fresh.find((story) => story.state === HOME_STATE) ?? fresh[0] ?? latest[0];
}

/** Other chosen stories first, then the newest ones, with at least two from the district when there are any. */
function chooseSmall(rest: NewsArticle[]): NewsArticle[] {
  const local = rest.filter(isLocal).slice(0, LOCAL_SMALL_STORIES);
  const others = rest.filter((story) => !local.includes(story)).slice(0, SMALL_STORIES - local.length);
  const picked = new Set([...local, ...others]);
  return rest.filter((story) => picked.has(story));
}

export const getHero = cache(async (): Promise<Hero> => {
  const [chosen, latest, [groundReport], [interview], [podcast]] = await Promise.all([
    getFeaturedNews(), getLatestNews(40), getLatestGroundReports(1), getLatestInterviews(1), getPodcastVideos(1),
  ]);
  const lead = chooseLead(chosen, latest);
  const seen = new Set([lead?.slug]);
  const rest = [...chosen, ...latest].filter((story) => !seen.has(story.slug) && seen.add(story.slug));
  const small = chooseSmall(rest);
  const interviewIsNewer = Boolean(interview && (!podcast || new Date(interview.publishedAt) > new Date(podcast.publishedAt)));

  const hero: Hero = { lead, small, groundReport, ...(interviewIsNewer ? { interview } : { podcast }), shown: new Set() };
  hero.shown = new Set(
    [
      ...[lead, ...small].map((story) => story && `/news/${story.slug}`),
      groundReport && `/ground-report/${groundReport.slug}`,
      hero.interview && `/interview/${hero.interview.slug}`,
      hero.podcast && `/video/${hero.podcast.slug}`,
    ].filter((href) => href !== undefined)
  );
  return hero;
});
