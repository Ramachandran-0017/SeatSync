import type { Show } from "./api";

export const films = [
  {
    name: "Orbit Nine",
    venue: "Nova Cinemas · Screen 1",
    city: "Chennai",
    price: 199,
    info: "English · Sci-fi · 2h 14m",
  },
  {
    name: "Monsoon Bay",
    venue: "Harbour Cinema · Screen 2",
    city: "Bengaluru",
    price: 180,
    info: "Tamil · Drama · 2h 08m",
  },
  {
    name: "Night Run",
    venue: "Metro Multiplex · Screen 3",
    city: "Hyderabad",
    price: 220,
    info: "Telugu · Action · 2h 20m",
  },
];
export const movieInfo = (e: Show) =>
  e.category === "Movies"
    ? (films.find((f) => f.name === e.name)?.info ?? "Movies")
    : e.category;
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
        day(s) === day(e),
    )
    .sort((a, b) => a.starts - b.starts);
}
