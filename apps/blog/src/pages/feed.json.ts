import type { APIRoute } from "astro";
import { SITE_DESCRIPTION, SITE_NAME } from "@/lib/constants";
import { getSortedArticles } from "@/lib/content";
import { getFeedItems } from "@/lib/content/feed";

const JSON_FEED_VERSION = "https://jsonfeed.org/version/1.1";

export const GET: APIRoute = async (context) => {
  const site = context.site ?? new URL(context.url);
  const items = await getFeedItems(await getSortedArticles());

  return new Response(
    JSON.stringify({
      version: JSON_FEED_VERSION,
      title: SITE_NAME,
      description: SITE_DESCRIPTION,
      language: "ja",
      home_page_url: new URL("/", site).href,
      feed_url: new URL("/feed.json", site).href,
      items: items.map((item) => ({
        id: new URL(item.path, site).href,
        url: new URL(item.path, site).href,
        title: item.title,
        summary: item.description,
        image: new URL(item.imagePath, site).href,
        tags: [item.categoryName],
        ...(item.publishedAt && {
          date_published: item.publishedAt.toISOString(),
        }),
      })),
    }),
    { headers: { "Content-Type": "application/feed+json; charset=utf-8" } },
  );
};
