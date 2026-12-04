import { getCollection } from "astro:content";
import rss from "@astrojs/rss";
import type { APIRoute, GetStaticPaths } from "astro";
import { SITE_DESCRIPTION, SITE_NAME } from "@/lib/constants";
import { getSortedArticles, getVisibleArticles } from "@/lib/content";
import {
  createCacheKey,
  digestOf,
  getSiteCacheKeyParts,
} from "@/lib/content/cache-key";
import { getFeedItems } from "@/lib/content/feed";

export const getStaticPaths: GetStaticPaths = async () => {
  const categories = await getCollection("categories");
  const siteCacheKeyParts = await getSiteCacheKeyParts();

  return Promise.all(
    categories.map(async (category) => ({
      params: { category: category.id },
      props: { category },
      cacheKey: await createCacheKey(
        siteCacheKeyParts,
        digestOf(category),
        (
          await getVisibleArticles({
            filterPredicate: (article) =>
              article.data.category.id === category.id,
          })
        ).map(digestOf),
      ),
    })),
  );
};

export const GET: APIRoute = async (context) => {
  const { category } = context.props as {
    category: Awaited<ReturnType<typeof getCollection<"categories">>>[number];
  };
  const site = context.site ?? new URL(context.url).origin;
  const items = await getFeedItems(
    await getSortedArticles({
      filterPredicate: (article) => article.data.category.id === category.id,
    }),
  );

  return rss({
    title: `${category.data.name} | ${SITE_NAME}`,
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
    })),
  });
};
