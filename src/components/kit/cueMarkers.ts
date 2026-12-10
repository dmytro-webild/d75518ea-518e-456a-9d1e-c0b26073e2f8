export const cueMarkers = (root: Element | null, action: "play" | "reset") => {
  root?.querySelectorAll("[data-marker-manual]").forEach((el) => el.dispatchEvent(new Event(`marker:${action}`)));
};
