// Phosphor Icons (MIT): один файл-спрайт вместо повторения рисунков в каждой карточке.
import { readFileSync } from "node:fs";
const NAMES = {
  telegram: "telegram-logo", youtube: "youtube-logo", facebook: "facebook-logo", x: "x-logo", threads: "threads-logo", web: "newspaper",
  eye: "eye", heart: "heart", repost: "repeat", reply: "chat-circle", trend: "trend-up", link: "link-simple", play: "play-fill", split: "arrows-split",
  share: "export", copy: "copy", download: "download-simple", close: "x", search: "magnifying-glass", sliders: "sliders-horizontal", calendar: "calendar-blank",
  left: "caret-left", right: "caret-right", down: "caret-down", sun: "sun", moon: "moon", check: "seal-check", support: "hand-heart", translate: "translate", external: "arrow-up-right",
  all: "squares-four", politics: "bank", world: "globe-hemisphere-west", incidents: "siren", society: "users-three", economy: "chart-line-up", technology: "cpu",
  culture: "palette", sport: "soccer-ball", environment: "cloud-sun", other: "dots-three-circle",
};
export const ICONS = Object.keys(NAMES);
export function iconSprite() {
  const symbols = Object.entries(NAMES).map(([name, asset]) => {
    const svg = readFileSync(new URL(`../../node_modules/@phosphor-icons/core/assets/${asset.endsWith("-fill") ? "fill" : "regular"}/${asset}.svg`, import.meta.url), "utf8");
    const inner = svg.match(/<svg[^>]*>([\s\S]*)<\/svg>/)[1].replace(/<rect width="256" height="256" fill="none"\/>/, "");
    return `<symbol id="i-${name}" viewBox="0 0 256 256" fill="currentColor">${inner}</symbol>`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg">${symbols.join("")}</svg>`;
}
