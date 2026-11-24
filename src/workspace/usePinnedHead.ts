import { onBeforeUnmount, onMounted, ref, type Ref } from "vue";

/**
 * A page head pinned to the top of the scrolling `<main>` (DECISIONS.md D-078, after the sticky editor header of the
 * ux-overhaul branch): the title and the main action stay in sight while the rest of the page scrolls under it.
 *
 * - `stuck` turns true once the page has scrolled, so the head can draw its lower edge only while content passes under
 *   it;
 * - `<main>`'s `scroll-padding-top` follows the head's height, so a field focused from the error summary, by Tab, or
 *   by an anchor lands just below the head instead of under it. It is set only while the head is really sticky: on
 *   short viewports (high zoom) the head scrolls away with the page, to leave room for the content.
 */
export function usePinnedHead(head: Ref<HTMLElement | null>): { stuck: Ref<boolean> } {
  const stuck = ref(false);
  let main: HTMLElement | null = null;
  let observer: ResizeObserver | null = null;

  function measure() {
    const el = head.value;
    if (!main || !el) return;
    const sticky = getComputedStyle(el).position === "sticky";
    main.style.scrollPaddingTop = sticky ? `${Math.ceil(el.getBoundingClientRect().height) + 8}px` : "";
  }
  function onScroll() {
    stuck.value = !!main && main.scrollTop > 4;
  }

  onMounted(() => {
    main = head.value?.closest("main") ?? null;
    if (!main) return;
    main.addEventListener("scroll", onScroll, { passive: true });
    observer = new ResizeObserver(measure);
    if (head.value) observer.observe(head.value);
    window.addEventListener("resize", measure);
    measure();
    onScroll();
  });
  onBeforeUnmount(() => {
    main?.removeEventListener("scroll", onScroll);
    main?.style.removeProperty("scroll-padding-top");
    observer?.disconnect();
    window.removeEventListener("resize", measure);
  });

  return { stuck };
}

/**
 * Classes of a pinned head inside `<main>` (`px-4 pt-6 md:px-7`): it reaches the edges of `<main>`, keeps the canvas
 * colour so content scrolls under it unseen, and pins only from 560 px of viewport height, so at 200 % zoom or on a
 * phone in landscape it scrolls with the page (WCAG 1.4.10). A sticky box stops at the scroll container's padding, so
 * `-top-6` cancels `<main>`'s `pt-6` and the head meets the app header with no gap for content to show through. Its own
 * top padding is 16 px (owner request, 2026-11-19).
 */
export const PINNED_HEAD_CLASS =
  "[@media(min-height:560px)]:sticky -top-6 z-20 -mx-4 -mt-6 bg-background px-4 pt-4 md:-mx-7 md:px-7 transition-shadow";
export const PINNED_HEAD_STUCK_CLASS = "border-b border-border shadow-[0_6px_14px_-10px_rgba(3,7,18,0.35)]";
