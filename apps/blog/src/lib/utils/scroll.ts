const BOTTOM_THRESHOLD_PX = 400;

export const isAtBottom = () =>
  window.innerHeight + window.scrollY >=
  document.body.offsetHeight - BOTTOM_THRESHOLD_PX;
