import { type CollectionEntry, getEntry } from "astro:content";
import { link } from "astro-typed-links/link";
import { parseDate } from "@/lib/content/date";
import { markdownToReadableString } from "@/lib/content/markdown";
import { truncateString } from "@/lib/utils/strings";

export interface FeedItem {
  title: string;
  description: string;
  categoryName: string;
  path: string;
  imagePath: string;
  publishedAt?: Date;
}

export const getFeedItems = (articles: CollectionEntry<"articles">[]) =>
  Promise.all(
    articles.map(async (article): Promise<FeedItem> => {
      const category = await getEntry(article.data.category);

      if (!category) {
        throw new Error(
          `Category ${article.data.category.id} not found for article ${article.id}`,
        );
      }

      return {
        title: article.data.title,
        description: truncateString(
          await markdownToReadableString(article.body),
        ),
        categoryName: category.data.name,
        path: link("/articles/[category]/[slug]", {
          params: { category: category.id, slug: article.id },
        }),
        imagePath: `/assets/og/${category.id}/${article.id}.png`,
        ...(article.data.publishedAt && {
          publishedAt: parseDate(article.data.publishedAt),
        }),
      };
    }),
  );
