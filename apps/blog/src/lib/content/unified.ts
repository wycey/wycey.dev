/** biome-ignore-all lint/suspicious/noExplicitAny: Uses untyped keys to store original nodes */

import { execFile } from "node:child_process";
import { basename, dirname } from "node:path";
import { promisify } from "node:util";
import { loadDefaultJapaneseParser } from "budoux";
import type * as hast from "hast";
import { h } from "hastscript";
import type * as mdast from "mdast";
import type {
  ContainerDirective,
  LeafDirective,
  TextDirective,
} from "mdast-util-directive";
import { toString as mdastToString } from "mdast-util-to-string";
import type { Plugin } from "unified";
import { EXIT, SKIP, visit } from "unist-util-visit";

const budouxParser = loadDefaultJapaneseParser();
const execFileAsync = promisify(execFile);

export const remarkHeading1ToTitle: Plugin<[], mdast.Root> =
  () =>
  (tree, { data }) => {
    visit(tree, "heading", (node, index, parent) => {
      if (node.depth === 1) {
        const title = mdastToString(node);

        if (!data.astro) {
          data.astro = {};
        }

        if (!data.astro.frontmatter) {
          data.astro.frontmatter = {};
        }

        data.astro.frontmatter.title = title;

        // Remove the original H1 heading from the content
        if (parent && index !== undefined) {
          parent.children.splice(index, 1);
        }

        return EXIT;
      }
    });
  };

export const remarkLastModified: Plugin<[], mdast.Root> =
  () => async (_, file) => {
    if (!file.data.astro?.frontmatter) {
      return;
    }

    const filepath = file.history[0];

    try {
      // コンテンツはサブモジュールなので、親リポジトリではなくファイルのあるディレクトリで git を実行する
      const { stdout } = await execFileAsync(
        "git",
        ["log", "-1", "--format=%cI", "--", basename(filepath)],
        { cwd: dirname(filepath) },
      );

      file.data.astro.frontmatter.lastModified = stdout.trim();
    } catch (error) {
      const contextualError = new Error(
        `Failed to retrieve last modified date via git log for file "${filepath}": ${error instanceof Error ? error.message : String(error)}`,
      );

      (contextualError as any).cause = error;

      throw contextualError;
    }
  };

export interface RemarkRevertTextDirectiveOptions {
  allowedNames?: string[];
}

const CONTAINER_DIRECTIVE_FENCE_REGEX = /^\s*:{3,}\s*$/;

const sliceSource = (source: string, node: mdast.Nodes) => {
  const start = node.position?.start.offset;
  const end = node.position?.end.offset;

  return start === undefined || end === undefined
    ? undefined
    : source.slice(start, end);
};

// ディレクティブ記法のうち label の中身だけをそのまま描画し、前後は原文のテキストに戻す
const revertInlineDirective = (
  source: string,
  node: TextDirective | LeafDirective,
): mdast.PhrasingContent[] => {
  const nodeStart = node.position?.start.offset;
  const nodeEnd = node.position?.end.offset;
  const firstChild = node.children[0]?.position?.start.offset;
  const lastChild = node.children.at(-1)?.position?.end.offset;

  if (
    nodeStart === undefined ||
    nodeEnd === undefined ||
    firstChild === undefined ||
    lastChild === undefined
  ) {
    return [
      {
        type: "text",
        value: sliceSource(source, node) ?? `:${node.name}`,
      },
    ];
  }

  return [
    { type: "text", value: source.slice(nodeStart, firstChild) },
    ...node.children,
    { type: "text", value: source.slice(lastChild, nodeEnd) },
  ];
};

const revertContainerDirective = (
  source: string,
  node: ContainerDirective,
): mdast.RootContent[] => {
  const raw = sliceSource(source, node);
  const children = node.children.filter(
    (child) =>
      !(child.data as { directiveLabel?: boolean } | undefined)?.directiveLabel,
  );

  if (raw === undefined) return children;

  const lines = raw.split("\n");
  const closingLine = lines.length > 1 ? lines.at(-1) : undefined;
  const hasClosingFence =
    closingLine !== undefined &&
    CONTAINER_DIRECTIVE_FENCE_REGEX.test(closingLine);

  return [
    { type: "paragraph", children: [{ type: "text", value: lines[0].trim() }] },
    ...children,
    ...(hasClosingFence
      ? [
          {
            type: "paragraph" as const,
            children: [{ type: "text" as const, value: closingLine.trim() }],
          },
        ]
      : []),
  ];
};

export interface RemarkRevertTextDirectiveOptions {
  allowedNames?: string[];
}

// 許可していない名前のディレクティブ(12:30 や std:cout[x] など)を原文どおりの表示に戻す
export const remarkRevertTextDirective: Plugin<
  [RemarkRevertTextDirectiveOptions],
  mdast.Root
> =
  ({ allowedNames = [] }) =>
  (tree, file) => {
    const source = String(file);

    visit(tree, (node, index, parent) => {
      if (
        node.type !== "textDirective" &&
        node.type !== "leafDirective" &&
        node.type !== "containerDirective"
      )
        return;

      if (allowedNames.includes(node.name) || index === undefined || !parent)
        return;

      let replacement: mdast.RootContent[];

      if (node.type === "textDirective") {
        replacement = revertInlineDirective(source, node);
      } else if (node.type === "leafDirective") {
        replacement = [
          {
            type: "paragraph",
            children: revertInlineDirective(source, node),
          },
        ];
      } else {
        replacement = revertContainerDirective(source, node);
      }

      parent.children.splice(index, 1, ...(replacement as any[]));

      // 差し替えた子ノードに含まれる入れ子のディレクティブも処理する
      return index;
    });
  };

const FANCYBOX_EXCLUDED_CLASS_NAMES = ["og-card-container"];

export const rehypeFancybox: Plugin<[], hast.Root> = () => (tree) => {
  visit(tree, "element", (node, _, parent) => {
    // リンクカードなど記事の図ではない画像を拡大対象から外す
    const { className } = node.properties ?? {};
    const classNames = Array.isArray(className)
      ? className.map(String)
      : String(className ?? "").split(/\s+/);
    if (
      classNames.some((name) => FANCYBOX_EXCLUDED_CLASS_NAMES.includes(name))
    ) {
      return SKIP;
    }

    if (node.tagName !== "img") return;
    if (
      parent?.type === "element" &&
      (parent.tagName === "a" || parent.tagName === "p")
    ) {
      return;
    }

    node.properties = {
      ...node.properties,
      "data-fancybox": "article-gallery",
    };
  });
};

const TABLE_WRAPPER_CLASS_NAME = "table-wrapper";

// 幅の広い表を横スクロールさせる。キーボードでも操作できるよう wrapper をフォーカス可能にする
export const rehypeTableWrapper: Plugin<[], hast.Root> = () => (tree) => {
  visit(tree, "element", (node, index, parent) => {
    if (node.tagName !== "table" || index === undefined || !parent) return;

    if (
      parent.type === "element" &&
      (parent.properties?.className as string[] | undefined)?.includes(
        TABLE_WRAPPER_CLASS_NAME,
      )
    ) {
      return;
    }

    parent.children.splice(
      index,
      1,
      h("div", { className: [TABLE_WRAPPER_CLASS_NAME], tabIndex: 0 }, node),
    );
  });
};

export const rehypeTypstMathDisplay: Plugin<[], hast.Root> = () => {
  return (tree) => {
    visit(tree, "element", (node, index, parent) => {
      if (
        node.tagName !== "svg" ||
        !(node.properties?.className as string[])?.includes("typst-doc")
      ) {
        return;
      }

      if (index === undefined) return;
      if (parent?.type !== "element") return;
      if (parent.tagName !== "p") return;
      if (parent.children.length !== 1) return;

      node.properties = {
        ...node.properties,
        dataMathDisplay: true,
      };
    });
  };
};

export const rehypeRecordHeadings: Plugin<[], hast.Root> = () => {
  return (tree, file) => {
    const slugs: string[] = [];

    visit(tree, "element", (node) => {
      if (/^h[1-6]$/.test(node.tagName) && node.properties?.id) {
        slugs.push(String(node.properties.id));
      }
    });

    if ((file.data as any).astro?.frontmatter) {
      (file.data as any).astro.frontmatter.validHeadingSlugs = slugs;
    }
  };
};

export interface RehypeBudouxOptions {
  include?: string[];
}

export const rehypeBudoux: Plugin<[RehypeBudouxOptions], hast.Root> = ({
  include = [],
}) => {
  return (tree) => {
    visit(tree, "text", (node, index, parent) => {
      if (node.value.trim().length === 0) return;
      if (index === undefined) return;
      if (parent?.type !== "element") return;
      if (!include.includes(parent.tagName)) return;

      const parsedNode = budouxParser
        .parse(node.value)
        .flatMap((value, i) => [
          ...(i > 0 ? [h("wbr")] : []),
          { type: "text" as const, value },
        ]);

      parent.children.splice(index, 1, ...parsedNode);

      if (parsedNode.length > 1) {
        parent.properties ??= {};
        parent.properties.dataBudoux = true;
      }

      // 挿入したノードを再度走査しない
      return [SKIP, index + parsedNode.length];
    });
  };
};

export const rehypeMermaidSource: Plugin<[], hast.Root> = () => (tree) => {
  visit(tree, "element", (node, index, parent) => {
    if (node.tagName !== "pre" || index === undefined || !parent) return;

    const [codeNode] = node.children;

    if (
      codeNode?.type !== "element" ||
      codeNode.tagName !== "code" ||
      !(codeNode.properties?.className as string[] | undefined)?.includes(
        "language-mermaid",
      )
    ) {
      return;
    }

    parent.children.splice(
      index,
      1,
      h(
        "pre",
        { className: ["mermaid"] },
        codeNode.children
          .map((child) => (child.type === "text" ? child.value : ""))
          .join(""),
      ),
    );
  });
};
