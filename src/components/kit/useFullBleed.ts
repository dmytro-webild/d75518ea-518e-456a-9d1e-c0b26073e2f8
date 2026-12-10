import { useLayoutEffect, type RefObject } from "react";

export const useFullBleed = (ref: RefObject<HTMLElement | null>) => {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const root = document.documentElement;
    const set = () => el.style.setProperty("--sbw", `${Math.max(0, window.innerWidth - root.clientWidth)}px`);
    set();
    const observer = new ResizeObserver(set);
    observer.observe(root);
    window.addEventListener("resize", set);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", set);
    };
  }, [ref]);
};
