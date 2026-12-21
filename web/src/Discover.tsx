import { useState } from "react";
import {
  ArrowUpRight,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  CalendarDays,
  MapPin,
  Heart,
  Clapperboard,
  Music2,
  Drama,
  MicVocal,
  Trophy,
  LayoutGrid,
  Sparkles,
} from "lucide-react";
import { Show, date, money } from "./api";
import { Poster } from "./Poster";
import { filmFor, screenings } from "./movies";
import { ScreeningChoice } from "./ScreeningChoice";
const titleKey = (e: Show) =>
  e.category === "Movies"
    ? "movie:" + e.name.trim().toLowerCase()
    : String(e.id);
const distinct = (values: string[]) => [...new Set(values)];
const filters = [
  "All events",
  "Movies",
  "Music",
  "Comedy",
  "Theatre",
  "Sports",
  "Saved",
];
const icons = [
  LayoutGrid,
  Clapperboard,
  Music2,
  MicVocal,
  Drama,
  Trophy,
  Heart,
];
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
  const [saved, save] = useState<(number | string)[]>(() =>
    JSON.parse(localStorage.getItem("seatsync:saved") || "[]"),
  );
  const [language, setLanguage] = useState("");
  const [choices, setChoices] = useState<Show[]>();
  const languages = distinct(
    shows.flatMap((e) => (e.language ? [e.language] : [])),
  ).sort();
  const active = languages.includes(language) ? language : "";
  const all = new Map<string, Show[]>(),
    matches = new Map<string, Show[]>();
  function add(map: Map<string, Show[]>, e: Show) {
    const key = titleKey(e);
    if (!map.has(key)) map.set(key, []);
    map.get(key)!.push(e);
  }
  const query = q.trim().toLowerCase();
  for (const e of shows) {
    add(all, e);
    if (active && e.language !== active) continue;
    if (filter !== "All events" && filter !== "Saved" && filter !== e.category)
      continue;
    if (
      ![
        e.name,
        e.city,
        e.category,
        e.venue,
        e.language,
        e.format,
        filmFor(e)?.genre,
      ]
        .join(" ")
        .toLowerCase()
        .includes(query)
    )
      continue;
    add(matches, e);
  }
  const options = (e: Show) => matches.get(titleKey(e))!;
  const isSaved = (e: Show) =>
    all
      .get(titleKey(e))!
      .some((s) => saved.includes(s.id) || saved.includes(titleKey(s)));
  const compare = (a: Show, b: Show) =>
    (sort === "price" ? a.price - b.price : 0) ||
    a.starts - b.starts ||
    a.id - b.id;
  const list = [...matches.values()]
    .map((group) => group.sort(compare)[0])
    .filter((e) => filter !== "Saved" || isSaved(e))
    .sort(compare);
  const featured =
    query || filter === "Saved" || list.length < 2 ? [] : list.slice(0, 3);
  const f = featured[index % featured.length];
  function info(e: Show) {
    const names = distinct(
      options(e).flatMap((s) => (s.language ? [s.language] : [])),
    );
    return (
      [names.join(", "), filmFor(e)?.genre].filter(Boolean).join(" · ") ||
      e.category
    );
  }
  function locationLabel(e: Show) {
    const cities = distinct(options(e).map((s) => s.city));
    return cities.length > 1 ? cities.join(", ") : e.venue + ", " + e.city;
  }
  function start(e: Show) {
    if (
      e.category !== "Movies" ||
      screenings(options(e), e).length === options(e).length
    )
      open(e);
    else setChoices(options(e));
  }
  function toggle(e: Show) {
    const key = titleKey(e);
    const ids = isSaved(e)
      ? saved.filter(
          (id) => id !== key && !all.get(key)!.some((s) => s.id === id),
        )
      : [...saved, key];
    save(ids);
    localStorage.setItem("seatsync:saved", JSON.stringify(ids));
  }
  function heart(e: Show) {
    return (
      <button
        className="like"
        aria-label={"Save " + e.name}
        aria-pressed={isSaved(e)}
        onClick={() => toggle(e)}
      >
        <Heart size={18} fill={isSaved(e) ? "currentColor" : "none"} />
      </button>
    );
  }
  return (
    <>
      {choices && (
        <ScreeningChoice
          shows={choices}
          open={open}
          close={() => setChoices(undefined)}
        />
      )}
      {f && (
        <section
          className={f.category === "Movies" ? "feature movie-hero" : "feature"}
          aria-label="Featured events"
        >
          <div className="scene">
            <Poster
              category={f.category}
              title={f.name}
              variant={f.id === 4 ? 1 : 0}
            />
          </div>
          <div className="feature-text">
            <div className="overline flex items-center gap-2">
              <Sparkles size={15} />{" "}
              {f.category === "Movies" ? "Featured movie" : "Featured event"}
            </div>
            <h1>{f.name}</h1>
            <div className="details">
              <span>
                <CalendarDays />
                {f.category === "Movies" ? info(f) : date(f.starts)}
              </span>
              <span>
                <MapPin />
                {locationLabel(f)}
              </span>
            </div>
            <button className="primary" onClick={() => start(f)}>
              Book tickets <ArrowRight size={18} />
            </button>
          </div>
          {heart(f)}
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
          <h2>
            {q
              ? "Search results"
              : filter === "Movies"
                ? "Now showing"
                : "Explore events"}
          </h2>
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
                onClick={() => {
                  setIndex(0);
                  setFilter(v);
                  if (v !== "Movies") setLanguage("");
                }}
              >
                <Icon size={16} />
                {v}
              </button>
            );
          })}
        </div>
        {filter === "Movies" && (
          <div className="languages">
            <select
              aria-label="Movie language"
              value={active}
              onChange={(e) => {
                setLanguage(e.target.value);
                setIndex(0);
              }}
            >
              <option value="">All languages</option>
              {languages.map((l) => (
                <option key={l}>{l}</option>
              ))}
            </select>
            <span>21 Dec 2026 listings · Demo showtimes</span>
          </div>
        )}
        <div className="cards">
          {list
            .filter((e) => e !== f)
            .map((e) => (
              <article
                key={e.id}
                className={e.category === "Movies" ? "card cinema" : "card"}
              >
                <button
                  onClick={() => start(e)}
                  className="block w-full text-left"
                >
                  <div className="art">
                    <Poster
                      category={e.category}
                      title={e.name}
                      variant={e.id === 4 ? 1 : 0}
                    />
                    <div className="day">
                      {date(e.starts, { day: "numeric" })}
                      <small>{date(e.starts, { month: "short" })}</small>
                    </div>
                  </div>
                  <div className="info">
                    <small>
                      {e.category === "Movies" ? (
                        info(e)
                      ) : (
                        <>
                          {e.category} <b>·</b>{" "}
                          {date(e.starts, {
                            weekday: "short",
                            hour: "numeric",
                            minute: "2-digit",
                            hour12: true,
                          })}
                        </>
                      )}
                    </small>
                    <h3>{e.name}</h3>
                    <div className="flex gap-1 items-center">
                      <MapPin size={15} />
                      {locationLabel(e)}
                    </div>
                    <div className="price">
                      <strong>
                        {options(e).some((s) => s.price !== e.price)
                          ? "From "
                          : ""}
                        {money(Math.min(...options(e).map((s) => s.price)))}
                      </strong>{" "}
                      per seat
                      {e.category === "Movies" ? " + GST " : " "}
                      {e.category === "Movies" && (
                        <span className="screen-count">
                          {distinct(options(e).map((s) => s.format || "")).join(
                            " / ",
                          )}
                        </span>
                      )}
                      <ArrowUpRight size={21} className="ml-auto" />
                    </div>
                  </div>
                </button>
                {heart(e)}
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
