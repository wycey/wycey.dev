import { type CollectionEntry, getCollection } from "astro:content";
import { getVisibleArticles } from "@/lib/content";

type DigestedEntry = Pick<CollectionEntry<"articles">, "id" | "digest">;

const toHex = (buffer: ArrayBuffer) =>
  Array.from(new Uint8Array(buffer), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");

// 増分ビルド(incrementalBuild)用に、ページの内容を決めるデータから短いキーを作る
export const createCacheKey = async (...parts: unknown[]) =>
  toHex(
    await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(JSON.stringify(parts)),
    ),
  );

export const digestOf = (entry: DigestedEntry | undefined) =>
  entry && [entry.id, entry.digest];

// ヘッダーなど全ページに共通して表示される情報(著者・カテゴリ・カテゴリごとの記事数)
export const getSiteCacheKeyParts = async () => {
  const [authors, categories, articles] = await Promise.all([
    getCollection("authors"),
    getCollection("categories"),
    getVisibleArticles(),
  ]);

  return [
    authors.map(digestOf),
    categories.map(digestOf),
    articles.map((article) => [article.id, article.data.category.id]).sort(),
  ];
};
