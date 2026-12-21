import { useState } from "react";
import {
  ArrowUpRight,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  CalendarDays,
  MapPin,
  Heart,
  Music2,
  Drama,
  MicVocal,
  Trophy,
  LayoutGrid,
  Sparkles,
} from "lucide-react";
import { Show, date, money } from "./api";
import { Poster } from "./Poster";
const filters = ["All events", "Music", "Comedy", "Theatre", "Sports", "Saved"];
const icons = [LayoutGrid, Music2, MicVocal, Drama, Trophy, Heart];
export function Discover({
  shows,
  open,
  q,
}: {
  shows: Show[];
  open: (e: Show) => void;
  q: string;
}) {
  const [index, setIndex] = useState(0),
    [filter, setFilter] = useState("All events"),
    [sort, setSort] = useState("date");
  const [saved, save] = useState<number[]>(() =>
    JSON.parse(localStorage.getItem("seatsync:saved") || "[]"),
  );
  const featured = shows.slice(0, 3),
    f = featured[index % featured.length];
  const list = shows
    .filter(
      (e) =>
        (filter === filters[0] ||
          filter === e.category ||
          (filter === "Saved" && saved.includes(e.id))) &&
        [e.name, e.city, e.category, e.venue]
          .join(" ")
          .toLowerCase()
          .includes(q.trim().toLowerCase()),
    )
    .sort((a, b) =>
      sort === "date" ? a.starts - b.starts : a.price - b.price,
    );
  function toggle(id: number) {
    const ids = saved.includes(id)
      ? saved.filter((v) => v !== id)
      : [...saved, id];
    save(ids);
    localStorage.setItem("seatsync:saved", JSON.stringify(ids));
  }
  return (
    <>
      {f && !q && (
        <section className="feature" aria-label="Featured events">
          <div className="scene">
            <Poster category={f.category} variant={f.id === 4 ? 1 : 0} />
          </div>
          <div className="feature-text">
            <div className="overline flex items-center gap-2">
              <Sparkles size={15} /> Featured event
            </div>
            <h1>{f.name}</h1>
            <div className="details">
              <span>
                <CalendarDays />
                {date(f.starts)}
              </span>
              <span>
                <MapPin />
                {f.venue}, {f.city}
              </span>
            </div>
            <button className="primary" onClick={() => open(f)}>
              Book tickets <ArrowRight size={18} />
            </button>
          </div>
          {featured.length > 1 && (
            <div className="slider">
              {featured.map((e, i) => (
                <button
                  key={e.id}
                  aria-label={"Feature " + e.name}
                  aria-pressed={f.id === e.id}
                  onClick={() => setIndex(i)}
                  className="dot"
                />
              ))}
              <button
                aria-label="Previous event"
                onClick={() =>
                  setIndex((index + featured.length - 1) % featured.length)
                }
              >
                <ChevronLeft />
              </button>
              <button
                aria-label="Next event"
                onClick={() => setIndex((index + 1) % featured.length)}
              >
                <ChevronRight />
              </button>
            </div>
          )}
        </section>
      )}
      <section className="discover">
        <div className="flex justify-between items-center gap-2">
          <h2>{q ? "Search results" : "Explore events"}</h2>
          <select
            className="sort"
            aria-label="Sort by"
            value={sort}
            onChange={(e) => setSort(e.target.value)}
          >
            <option value="date">Date: Soonest</option>
            <option value="price">Price: Low to high</option>
          </select>
        </div>
        <div className="filters">
          {filters.map((v, i) => {
            const Icon = icons[i];
            return (
              <button
                key={v}
                aria-pressed={filter === v}
                onClick={() => setFilter(v)}
              >
                <Icon size={16} />
                {v}
              </button>
            );
          })}
        </div>
        <div className="cards">
          {list.map((e) => (
            <article key={e.id} className="card">
              <button
                onClick={() => open(e)}
                className="block w-full text-left"
              >
                <div className="art">
                  <Poster category={e.category} variant={e.id === 4 ? 1 : 0} />
                  <div className="day">
                    {date(e.starts, { day: "numeric" })}
                    <small>{date(e.starts, { month: "short" })}</small>
                  </div>
                </div>
                <div className="info">
                  <small>
                    {e.category} <b>·</b>{" "}
                    {date(e.starts, {
                      weekday: "short",
                      hour: "numeric",
                      minute: "2-digit",
                      hour12: true,
                    })}
                  </small>
                  <h3>{e.name}</h3>
                  <div className="flex gap-1 items-center">
                    <MapPin size={15} />
                    {e.venue}, {e.city}
                  </div>
                  <div className="price">
                    <strong>{money(e.price)}</strong> per seat{" "}
                    <ArrowUpRight size={21} className="ml-auto" />
                  </div>
                </div>
              </button>
              <button
                className="like"
                aria-label={"Save " + e.name}
                aria-pressed={saved.includes(e.id)}
                onClick={() => toggle(e.id)}
              >
                <Heart
                  size={18}
                  fill={saved.includes(e.id) ? "currentColor" : "none"}
                />
              </button>
            </article>
          ))}
        </div>
        {!list.length && (
          <div className="empty">
            {filter === "Saved"
              ? "Use the heart on an event to save it here."
              : "No matching events. Try another search or city."}
          </div>
        )}
      </section>
    </>
  );
}
