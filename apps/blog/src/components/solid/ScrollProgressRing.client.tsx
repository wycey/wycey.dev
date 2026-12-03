/* @jsxImportSource solid-js */

import type { JSX } from "solid-js";

const RADIUS = 14;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
const SVG_SIZE = 34;
const CENTER = SVG_SIZE / 2;

export const ScrollProgressRing = (props: { children: JSX.Element }) => {
  return (
    <span class="relative inline-flex items-center justify-center size-[1em]">
      <svg
        class="absolute left-1/2 top-1/2"
        pointer-events="none"
        width={SVG_SIZE}
        height={SVG_SIZE}
        viewBox={`0 0 ${SVG_SIZE} ${SVG_SIZE}`}
        fill="none"
        style={{ transform: "translate(-50%, -50%) rotate(-90deg)" }}
      >
        <title>スクロール進捗</title>
        <circle
          cx={CENTER}
          cy={CENTER}
          r={RADIUS}
          stroke="currentColor"
          stroke-width="1.5"
          class="opacity-15"
        />
        <circle
          class="scroll-progress-ring"
          cx={CENTER}
          cy={CENTER}
          r={RADIUS}
          stroke="currentColor"
          stroke-width="1.5"
          stroke-linecap="round"
          stroke-dasharray={`${CIRCUMFERENCE}`}
          stroke-dashoffset={`${CIRCUMFERENCE}`}
        />
      </svg>
      {props.children}
    </span>
  );
};
