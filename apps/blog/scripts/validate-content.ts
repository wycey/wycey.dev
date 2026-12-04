import { glob, readFile } from "node:fs/promises";
import { basename, dirname, relative, resolve } from "node:path";
import matter from "gray-matter";
import { parse as parseYaml } from "yaml";

const CONTENT_DIR = resolve(import.meta.dirname, "../content");
const ARTICLES_DIR = resolve(CONTENT_DIR, "articles");
const CATEGORIES_DIR = resolve(CONTENT_DIR, "categories");

const errors: string[] = [];

const categoryTagSlugs = new Map<string, Set<string>>();

for await (const path of glob("*.yaml", { cwd: CATEGORIES_DIR })) {
  const category = parseYaml(
    await readFile(resolve(CATEGORIES_DIR, path), "utf8"),
  );

  categoryTagSlugs.set(
    basename(path, ".yaml"),
    new Set((category.tags ?? []).map((tag: { slug: string }) => tag.slug)),
  );
}

const articleDirsBySlug = new Map<string, string[]>();

for await (const path of glob("*/*/index.{md,mdx}", { cwd: ARTICLES_DIR })) {
  const articleDir = dirname(path);
  const [categoryDirName, slug] = articleDir.split("/");
  const { data } = matter(await readFile(resolve(ARTICLES_DIR, path), "utf8"));

  articleDirsBySlug.set(slug, [
    ...(articleDirsBySlug.get(slug) ?? []),
    articleDir,
  ]);

  if (data.category !== categoryDirName) {
    errors.push(
      `${articleDir}: frontmatter の category "${data.category}" が配置ディレクトリ "${categoryDirName}" と一致しません`,
    );
  }

  const validTagSlugs = categoryTagSlugs.get(data.category);

  for (const tag of data.tags ?? []) {
    if (!validTagSlugs?.has(tag)) {
      errors.push(
        `${articleDir}: タグ "${tag}" がカテゴリ "${data.category}" に定義されていません`,
      );
    }
  }
}

for (const [slug, dirs] of articleDirsBySlug) {
  if (dirs.length > 1) {
    errors.push(
      `slug "${slug}" が複数のカテゴリで重複しています: ${dirs.join(", ")}`,
    );
  }
}

if (errors.length > 0) {
  console.error(
    `コンテンツの検証に失敗しました (${relative(process.cwd(), CONTENT_DIR) || "."})\n- ${errors.join("\n- ")}`,
  );
  process.exit(1);
}
