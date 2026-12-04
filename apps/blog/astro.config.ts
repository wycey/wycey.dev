import cloudflare from "@astrojs/cloudflare";
import { unified } from "@astrojs/markdown-remark";
import react from "@astrojs/react";
import sitemap from "@astrojs/sitemap";
import solid from "@astrojs/solid-js";
import { pluginCollapsibleSections } from "@expressive-code/plugin-collapsible-sections";
import { pluginLineNumbers } from "@expressive-code/plugin-line-numbers";
import rehypeFigureCaption from "@ljoss/rehype-figure-caption";
import rehypeTypst from "@myriaddreamin/rehype-typst";
import remarkEmbedder, {
  type RemarkEmbedderOptions,
} from "@remark-embedder/core";
import oEmbedTransformer, {
  type Config as OEmbedTransformerConfig,
} from "@remark-embedder/transformer-oembed";
import {
  defineConfig,
  envField,
  sharpImageService,
  svgoOptimizer,
} from "astro/config";
import expressiveCode from "astro-expressive-code";
import minifyHtml from "astro-minify-html-swc";
import typedLinks from "astro-typed-links";
import browserslist from "browserslist";
import { browserslistToTargets } from "lightningcss";
import rehypeAutolinkHeadings, {
  type Options as RehypeAutolinkHeadingsOptions,
} from "rehype-autolink-headings";
import rehypeCallouts, {
  type UserOptions as RehypeCalloutsOptions,
} from "rehype-callouts";
import rehypeExternalLinks, {
  type Options as RehypeExternalLinksOptions,
} from "rehype-external-links";
import rehypeOGCard, { type RehypeOGCardOptions } from "rehype-og-card";
import rehypeSlug from "rehype-slug";
import remarkBreaks from "remark-breaks";
import remarkCjkFriendly from "remark-cjk-friendly";
import remarkGfmStrikethroughCjkFriendly from "remark-cjk-friendly-gfm-strikethrough";
import remarkDirective from "remark-directive";
import remarkEmoji, { type RemarkEmojiOptions } from "remark-emoji";
import remarkMath from "remark-math";
import remarkNormalizeHeadings from "remark-normalize-headings";
import remarkRubyDirective from "remark-ruby-directive";
import remarkSectionize from "remark-sectionize";
import { visualizer } from "rollup-plugin-visualizer";
import { createGenerator } from "unocss";
import unoCSS from "unocss/astro";
import {
  type RehypeBudouxOptions,
  type RemarkRevertTextDirectiveOptions,
  rehypeBudoux,
  rehypeFancybox,
  rehypeMermaidSource,
  rehypeRecordHeadings,
  rehypeTableWrapper,
  rehypeTypstMathDisplay,
  remarkHeading1ToTitle,
  remarkLastModified,
  remarkRevertTextDirective,
} from "@/lib/content/unified";
import { cacheSaveIntegration, createCache } from "@/lib/integrations/cache";
import { createArticleLastmodSerializer } from "@/lib/integrations/sitemap";
import unoConfig from "./uno.config";

const isAnalyze = process.env.ANALYZE === "true" || process.env.ANALYZE === "1";
const isProd = process.env.NODE_ENV === "production";

const PRODUCTION_BRANCH = "main";

// Workers Builds のプレビュービルド(本番ブランチ以外)でだけ CSP を有効にして、違反を事前に確認する
const isPreviewBuild =
  process.env.WORKERS_CI === "1" &&
  process.env.WORKERS_CI_BRANCH !== PRODUCTION_BRANCH;

// 設定が異なるビルド同士で増分ビルドのキャッシュを壊し合わないよう、プレビューでは別ディレクトリを使う
const PREVIEW_CACHE_DIR = "./node_modules/.astro-preview/";

// 本番ビルドでは console.log / console.debug の呼び出しを除去する
const REMOVED_CONSOLE_METHODS = ["console.log", "console.debug"];

const remarkEmbedderCache = createCache(
  "./node_modules/.astro/remark-embedder.json",
);

const unoCtx = await createGenerator(unoConfig);

// Pages disallowed in robots.txt must not be listed in the sitemap
const SITEMAP_EXCLUDED_PATHS = ["/search"];
const ARTICLES_CONTENT_DIR = "./content/articles";

// https://astro.build/config
export default defineConfig({
  site: "https://blog.wycey.dev",
  output: "static",
  adapter: cloudflare({
    imageService: {
      build: "compile",
      runtime: "cloudflare-binding",
    },
  }),
  session: false,
  ...(isPreviewBuild && { cacheDir: PREVIEW_CACHE_DIR }),
  security: {
    csp: isPreviewBuild,
  },
  trailingSlash: "never",
  compressHTML: "jsx",
  build: {
    assets: "_assets",
    inlineStylesheets: "always",
  },
  server: {
    open: true,
  },
  image: {
    domains: ["blog.wycey.dev", "static.wycey.dev"],
    remotePatterns: [{ protocol: "https" }],
    responsiveStyles: true,
    layout: "constrained",
    service: sharpImageService({ kernel: "mks2021" }),
  },
  prefetch: {
    prefetchAll: true,
  },
  env: {
    schema: {
      SENTRY_DSN: envField.string({
        context: "client",
        access: "public",
        optional: true,
        url: true,
      }),
    },
  },
  integrations: [
    react({
      include: ["**/react/*"],
    }),
    solid({
      include: ["**/solid/*"],
    }),
    minifyHtml(),
    sitemap({
      filter: (page) =>
        !SITEMAP_EXCLUDED_PATHS.includes(new URL(page).pathname),
      serialize: createArticleLastmodSerializer(ARTICLES_CONTENT_DIR),
    }),
    typedLinks(),
    unoCSS({
      injectReset: true,
    }),
    expressiveCode({
      plugins: [pluginLineNumbers(), pluginCollapsibleSections()],
      themes: ["catppuccin-mocha", "catppuccin-latte"],
      useDarkModeMediaQuery: true,
      themeCssSelector: (theme) => `[data-theme='${theme.type}']`,
      defaultProps: {
        wrap: true,
        overridesByLang: {
          shellsession: {
            showLineNumbers: false,
            wrap: false,
          },
        },
      },
      styleOverrides: {
        borderColor: unoCtx.config.theme.colors.border.subtle,
      },
    }),
    cacheSaveIntegration(remarkEmbedderCache),
  ],
  vite: {
    build: {
      cssMinify: "lightningcss",
      ...(isProd && {
        rolldownOptions: {
          treeshake: { manualPureFunctions: REMOVED_CONSOLE_METHODS },
        },
      }),
    },
    css: {
      transformer: "lightningcss",
      lightningcss: {
        targets: browserslistToTargets(browserslist()),
      },
    },
    plugins: [
      isAnalyze &&
        visualizer({
          filename: "stats.html",
          template: "treemap-v2",
          gzipSize: true,
          brotliSize: true,
        }),
    ],
    optimizeDeps: {
      exclude: ["@resvg/resvg-js"],
    },
  },
  markdown: {
    processor: unified({
      remarkPlugins: [
        remarkBreaks,
        remarkDirective,
        [
          remarkRevertTextDirective,
          {
            allowedNames: ["ruby"],
          } satisfies RemarkRevertTextDirectiveOptions,
        ],
        remarkRubyDirective,
        remarkNormalizeHeadings,
        remarkHeading1ToTitle,
        remarkLastModified,
        [
          remarkEmoji,
          {
            accessible: true,
          } satisfies RemarkEmojiOptions,
        ],
        remarkMath,
        [
          // @ts-expect-error remarkEmbedder without .default causes type error, but with .default it works. This might be an issue with the type definitions of remarkEmbedder
          remarkEmbedder.default,
          {
            cache: remarkEmbedderCache,
            transformers: [
              [
                // @ts-expect-error Same as above regarding .default
                oEmbedTransformer.default,
                {
                  params: {
                    lang: "ja",
                    omit_script: true,
                    dnt: true,
                  },
                } satisfies OEmbedTransformerConfig,
              ],
            ],
          } satisfies RemarkEmbedderOptions,
        ],
        remarkCjkFriendly,
        remarkGfmStrikethroughCjkFriendly,
        remarkSectionize,
      ],
      remarkRehype: {
        footnoteLabel: "脚注",
        footnoteLabelProperties: {
          "data-footnote-label": "",
        },
        footnoteBackContent: "↩\u{FE0E}",
      },
      rehypePlugins: [
        rehypeSlug,
        rehypeRecordHeadings,
        [
          rehypeOGCard,
          {
            buildCache: true,
            buildCachePath: "./node_modules/.astro",
            enableSameTextURLConversion: true,
            serverCache: true,
            openInNewTab: true,
            serverCachePath: "./public",
          } satisfies RehypeOGCardOptions,
        ],
        [
          rehypeExternalLinks,
          {
            target: "_blank",
            rel: ["nofollow", "noreferrer"],
            content: {
              type: "element",
              tagName: "span",
              properties: {
                "aria-hidden": "true",
                "data-external-link-icon": "",
              },
              children: [],
            },
            test: (el, index, parent) => {
              if (
                parent &&
                parent.type === "element" &&
                parent.tagName === "div" &&
                parent.children.length === 1 &&
                (
                  (parent.properties.className as string[] | undefined) ?? []
                ).includes("og-card-container") &&
                index === 0
              ) {
                return false;
              }

              return el.tagName === "a";
            },
          } satisfies RehypeExternalLinksOptions,
        ],
        [
          rehypeAutolinkHeadings,
          {
            behavior: "append",
            properties: {
              ariaHidden: "true",
              tabIndex: -1,
              dataAutolink: "",
            },
            content: {
              type: "element",
              tagName: "span",
              properties: {
                className: ["icon"],
              },
              children: [],
            },
          } satisfies RehypeAutolinkHeadingsOptions,
        ],
        rehypeFigureCaption,
        rehypeFancybox,
        [
          rehypeCallouts,
          {
            theme: "obsidian",
            callouts: {
              note: {
                title: "ノート",
              },
              abstract: {
                title: "概要",
              },
              summary: {
                title: "要約",
              },
              tldr: {
                title: "TL;DR",
              },
              info: {
                title: "情報",
              },
              todo: {
                title: "ToDo",
              },
              tip: {
                title: "ヒント",
              },
              hint: {
                title: "ヒント",
              },
              important: {
                title: "重要",
              },
              success: {
                title: "成功",
              },
              check: {
                title: "チェック",
              },
              done: {
                title: "完了",
              },
              question: {
                title: "質問",
              },
              faq: {
                title: "FAQ",
              },
              warning: {
                title: "警告",
              },
              attention: {
                title: "注意",
              },
              caution: {
                title: "注意",
              },
              failure: {
                title: "失敗",
              },
              missing: {
                title: "不足",
              },
              fail: {
                title: "失敗",
              },
              danger: {
                title: "危険",
              },
              error: {
                title: "エラー",
              },
              bug: {
                title: "バグ",
              },
              example: {
                title: "例",
              },
              quote: {
                title: "引用",
              },
              cite: {
                title: "引用",
              },
            },
          } satisfies RehypeCalloutsOptions,
        ],
        [
          rehypeBudoux,
          {
            include: ["h1", "h2", "h3", "h4", "h5", "h6", "figcaption"],
          } satisfies RehypeBudouxOptions,
        ],
        rehypeMermaidSource,
        rehypeTableWrapper,
        rehypeTypst,
        rehypeTypstMathDisplay,
      ],
    }),
  },
  experimental: {
    contentIntellisense: true,
    svgOptimizer: svgoOptimizer(),
    incrementalBuild: true,
    clientPrerender: true,
  },
});
