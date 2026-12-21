import type { Show } from "./api";

import listings from "./films.json";
export const films = listings;
export const filmFor = (e: Show) =>
  films.find((f) => f.name === e.name && f.city === e.city);
export function movieInfo(e: Show) {
  const film = filmFor(e);
  return e.language
    ? [e.language, e.format, film?.genre].filter(Boolean).join(" · ")
    : e.category;
}
export function screenings(shows: Show[], e: Show) {
  if (e.category !== "Movies") return [e];
  const day = (s: Show) => Math.floor((s.starts + 19800) / 86400);
  return shows
    .filter(
      (s) =>
        s.category === e.category &&
        e.name === s.name &&
        s.city === e.city &&
        s.venue === e.venue &&
        s.language === e.language &&
        s.format === e.format &&
        day(s) === day(e),
    )
    .sort((a, b) => a.starts - b.starts);
}
