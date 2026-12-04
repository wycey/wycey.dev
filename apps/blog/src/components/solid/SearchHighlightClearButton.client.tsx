/* @jsxImportSource solid-js */

import { createEventListener } from "@solid-primitives/event-listener";
import { createSignal, onMount, Show } from "solid-js";
import {
  HIGHLIGHT_CHANGE_EVENT,
  HIGHLIGHT_NAME,
  HIGHLIGHT_QUERY_PARAM,
} from "@/lib/constants";
import { isAtBottom } from "@/lib/utils/scroll";

const EXIT_DURATION_MS = 150;

export const SearchHighlightClearButton = () => {
  const [query, setQuery] = createSignal<string | null>(null);
  const [isShown, setIsShown] = createSignal(false);

  let hasUserInteracted = false;
  let lastScrollY = 0;

  const syncState = () => {
    const isHighlighted =
      "highlights" in CSS && CSS.highlights.has(HIGHLIGHT_NAME);

    setQuery(
      isHighlighted
        ? new URLSearchParams(location.search).get(HIGHLIGHT_QUERY_PARAM)
        : null,
    );

    // 描画後に表示状態へ切り替えて、登場アニメーションを走らせる
    requestAnimationFrame(() => requestAnimationFrame(() => setIsShown(true)));
  };

  const clearHighlight = () => {
    CSS.highlights.delete(HIGHLIGHT_NAME);

    const url = new URL(location.href);

    url.searchParams.delete(HIGHLIGHT_QUERY_PARAM);
    history.replaceState(history.state, "", url);

    setIsShown(false);
    setTimeout(() => setQuery(null), EXIT_DURATION_MS);
  };

  onMount(() => {
    syncState();
    lastScrollY = window.scrollY;

    createEventListener(window, HIGHLIGHT_CHANGE_EVENT, syncState);

    // ハイライト位置への自動スクロールで消えないよう、操作があるまで無視する
    const markUserInteracted = () => {
      hasUserInteracted = true;
    };

    createEventListener(window, "wheel", markUserInteracted, { passive: true });
    createEventListener(window, "touchstart", markUserInteracted, {
      passive: true,
    });
    createEventListener(window, "pointerdown", markUserInteracted);
    createEventListener(window, "keydown", markUserInteracted);

    createEventListener(
      window,
      "scroll",
      () => {
        const scrollDelta = window.scrollY - lastScrollY;

        lastScrollY = window.scrollY;

        if (!(hasUserInteracted && query()) || scrollDelta === 0) return;

        setIsShown(scrollDelta < 0 || isAtBottom());
      },
      { passive: true },
    );
  });

  // fixed なので表示してもレイアウトは動かない。モバイルでは下端の共有ボタン帯を避けて持ち上げる
  return (
    <Show when={query()}>
      {(highlightQuery) => (
        <div
          fixed
          z="36"
          flex
          justify="center"
          print="hidden"
          inert={!isShown()}
          class="inset-x-4 bottom-24 lg:bottom-6 pointer-events-none"
        >
          <button
            type="button"
            onClick={clearHighlight}
            inline-flex=""
            items="center"
            gap="2"
            max-w="full"
            px="4"
            py="2"
            text="sm primary-fg-solid"
            rounded="full"
            bg="primary-bg hover:primary-bg-hover active:primary-bg-active"
            border="1 primary-border"
            shadow="lg"
            classList={{
              "cursor-pointer pointer-events-auto will-change-transform transition-[opacity,translate,scale,background-color]": true,
              // 登場はバネのように少しだけ弾み、退場は素早く引く
              "opacity-100 translate-y-0 scale-100 duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)]":
                isShown(),
              "opacity-0 translate-y-4 scale-90 duration-150 ease-[cubic-bezier(0.4,0,1,1)]":
                !isShown(),
            }}
          >
            <span class="block shrink-0 i-lucide:eraser" aria-hidden="true" />
            <span class="truncate">
              「{highlightQuery()}」のハイライトを解除
            </span>
          </button>
        </div>
      )}
    </Show>
  );
};
