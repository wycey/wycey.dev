/* @jsxImportSource solid-js */

import { createEventListener } from "@solid-primitives/event-listener";
import { createSignal, onCleanup, onMount } from "solid-js";
import { ScrollProgressRing } from "@/components/solid/ScrollProgressRing.client";
import {
  ShareButton,
  SquareButton,
} from "@/components/solid/SquareButton.client";
import { isAtBottom } from "@/lib/utils/scroll";

export interface ArticleActionButtonsProps {
  classList?: { [key: string]: boolean };
  shareTitle: string;
  shareText: string;
  shareUrl: string;
}

const InnerActionButtons = (
  props: ArticleActionButtonsProps & {
    applyShadow: boolean;
    showScrollToTop: boolean;
    onClickScrollToTop?: () => void;
  },
) => {
  const twitterShareUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(`${props.shareText.trim()}\n`)}&url=${encodeURIComponent(props.shareUrl.trim())}`;

  return (
    <>
      <SquareButton
        href="#article"
        aria-label="一番上へ戻る"
        onClick={props.onClickScrollToTop}
        classList={{
          "shadow-lg": props.applyShadow,
          "shadow-none": !props.applyShadow,
          "lg:shadow-none": true,
          "invisible pointer-events-none": !props.showScrollToTop,
          ...props.classList,
        }}
      >
        <ScrollProgressRing>
          <span class="block i-lucide:chevron-up" />
        </ScrollProgressRing>
      </SquareButton>
      <ShareButton
        shareTitle={props.shareTitle}
        shareText={props.shareText}
        shareUrl={props.shareUrl}
        aria-label="このページを共有"
        classList={{
          "shadow-lg": props.applyShadow,
          "shadow-none": !props.applyShadow,
          "lg:shadow-none": true,
          ...props.classList,
        }}
      />
      <SquareButton
        href={twitterShareUrl}
        target="_blank"
        rel="noreferrer"
        aria-label="このページをTwitterで共有"
        classList={{
          "hidden lg:block": true,
          "shadow-lg": props.applyShadow,
          "shadow-none": !props.applyShadow,
          "lg:shadow-none": true,
          ...props.classList,
        }}
      >
        <span class="block i-lucide:twitter" />
      </SquareButton>
    </>
  );
};

const TOP_THRESHOLD_PX = 100;

export const ArticleActionButtons = (props: ArticleActionButtonsProps) => {
  const [enableTransition, setEnableTransition] = createSignal(false);
  const [showFooter, setShowFooter] = createSignal(false);
  const [applyButtonShadow, setApplyButtonShadow] = createSignal(false);
  const [showScrollToTop, setShowScrollToTop] = createSignal(false);

  let suppressScrollFooter = false;

  const onClickScrollToTop = () => {
    setShowFooter(false);

    suppressScrollFooter = true;
  };

  let footerRef!: HTMLDivElement;
  let lastScrollY!: number;

  onMount(() => {
    const updateScrollability = () => {
      setShowScrollToTop(
        document.documentElement.scrollHeight > window.innerHeight,
      );
    };

    updateScrollability();
    createEventListener(window, "resize", updateScrollability);

    // リサイズ以外（遅延読込・details の開閉）でも高さは変わる
    const resizeObserver = new ResizeObserver(updateScrollability);

    resizeObserver.observe(document.documentElement);

    onCleanup(() => resizeObserver.disconnect());

    if (window.innerHeight >= document.body.offsetHeight || isAtBottom()) {
      setShowFooter(true);

      setApplyButtonShadow(false);
    }

    setTimeout(() => {
      // 初回アニメーション防止のため遅延して有効化
      setEnableTransition(true);
    });

    const clearSuppressScrollFooter = () => {
      suppressScrollFooter = false;
    };

    createEventListener(window, "wheel", clearSuppressScrollFooter);
    createEventListener(window, "touchstart", clearSuppressScrollFooter);
    createEventListener(window, "pointerdown", clearSuppressScrollFooter);
    createEventListener(window, "keydown", clearSuppressScrollFooter);

    lastScrollY = window.scrollY;

    // sticky で下端に張り付く間は、1px 狭めると部分交差になる
    const stickyObserver = new IntersectionObserver(
      ([entry]) => {
        setApplyButtonShadow(!!entry && entry.intersectionRatio < 1);
      },
      { rootMargin: "0px 0px -1px 0px", threshold: [1] },
    );

    stickyObserver.observe(footerRef);

    onCleanup(() => stickyObserver.disconnect());

    const onScroll = () => {
      if (window.scrollY === lastScrollY) {
        return;
      }

      if (!suppressScrollFooter) {
        if (window.scrollY <= lastScrollY || isAtBottom()) {
          setShowFooter(true);
        } else {
          setShowFooter(false);
        }

        if (window.scrollY <= TOP_THRESHOLD_PX) {
          setShowFooter(false);
        }
      }

      lastScrollY = window.scrollY;
    };

    createEventListener(window, "scroll", onScroll, { passive: true });
  });

  return (
    <>
      <footer
        ref={footerRef}
        sticky
        flex
        flex-row-reverse
        m="t-8 -b-8"
        pb="8"
        gap="4"
        z="36"
        print="hidden"
        lg="hidden"
        inert={!showFooter()}
        class="sticky inset-b-0 origin-c"
      >
        <InnerActionButtons
          applyShadow={applyButtonShadow()}
          showScrollToTop={showScrollToTop()}
          onClickScrollToTop={onClickScrollToTop}
          classList={{
            transition: enableTransition(),
            "duration-200": enableTransition(),
            "scale-0": !showFooter(),
            "opacity-0": !showFooter(),
          }}
          {...props}
        />
      </footer>
      <aside
        absolute
        h="full"
        flex-col
        gap="4"
        items="end"
        class="top-2 right--16 hidden lg:flex print:hidden!"
      >
        <section sticky flex flex-col gap="4" class="top-4">
          <InnerActionButtons
            applyShadow={applyButtonShadow()}
            showScrollToTop={showScrollToTop()}
            classList={{
              transition: true,
            }}
            {...props}
          />
        </section>
      </aside>
    </>
  );
};
