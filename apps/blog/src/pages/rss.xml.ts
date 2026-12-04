import rss from "@astrojs/rss";
import type { APIRoute } from "astro";
import { SITE_DESCRIPTION, SITE_NAME } from "@/lib/constants";
import { getSortedArticles } from "@/lib/content";
import { getFeedItems } from "@/lib/content/feed";

export const GET: APIRoute = async (context) => {
  const site = context.site ?? new URL(context.url).origin;
  const items = await getFeedItems(await getSortedArticles());

  return rss({
    title: SITE_NAME,
    description: SITE_DESCRIPTION,
    site,
    trailingSlash: false,
    customData: "<language>ja</language>",
    items: items.map((item) => ({
      title: item.title,
      description: item.description,
      categories: [item.categoryName],
      link: item.path,
      ...(item.publishedAt && { pubDate: item.publishedAt }),
      enclosure: {
        url: new URL(item.imagePath, site).href,
        type: "image/png",
        length: 0,
      },
    })),
  });
};
