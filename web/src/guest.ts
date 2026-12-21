import { fare } from "./pricing";
import type { Booking, Show } from "./api";
import { films } from "./movies";

// Only imported in the static build. No account data or payment details are stored.
const storageKey = "seatsync:guest:v1";
const catalog: [string, string, string, string, number][] = [
  ["Afterglow", "Music", "The Music Academy", "Chennai", 799],
  ["Off Script", "Comedy", "Medai", "Chennai", 499],
  ["The Last Act", "Theatre", "Ranga Shankara", "Bengaluru", 650],
  ["Blue Hour", "Music", "Museum Theatre", "Chennai", 999],
  ["City Derby", "Sports", "Indoor Arena", "Bengaluru", 450],
  ["Half Serious", "Comedy", "The Comedy Club", "Hyderabad", 549],
];
type State = { events: Show[]; tickets: Booking[] };
function read(now: number): State {
  const raw = localStorage.getItem(storageKey);
  const state: State = raw ? JSON.parse(raw) : { events: [], tickets: [] };
  const offset = 19800;
  const midnight = Math.floor((now + offset) / 86400) * 86400 - offset;
  const oldCount = state.events.length;
  state.events = state.events.filter(
    (e) => e.starts > now && (e.category !== "Movies" || e.id >= 1000),
  );
  let changed = oldCount !== state.events.length;
  if (!state.events.some((e) => e.category !== "Movies")) {
    state.events.push(
      ...catalog.map(([name, category, venue, city, rupees], i) => ({
        name,
        category,
        venue,
        city,
        price: rupees * 100,
        id: i + 1,
        rows: 8,
        columns: 12,
        starts: midnight + (5 + 3 * i) * 86400 + (19 + (i % 2)) * 3600 + 1800,
      })),
    );
    changed = true;
  }
  // Keep earlier guest tickets and live events when adding movies.
  films.forEach(({ name, venue, city, price, day, versions }, i) => {
    const existing = state.events.filter(
      (e) => e.category === "Movies" && e.name === name && e.city === city,
    );
    for (const e of existing) {
      if (!e.language) {
        Object.assign(e, versions[0]);
        changed = true;
      }
    }
    versions.forEach(({ language, format }, v) => {
      if (existing.some((e) => e.language === language && e.format === format))
        return;
      [750, 960, 1170].forEach((minutes, j) =>
        state.events.push({
          name,
          city,
          venue,
          language,
          format,
          category: "Movies",
          id: 1000 + i * 3 + j + v * 10000,
          price: price * 100,
          starts: midnight + day * 86400 + minutes * 60,
          rows: 8,
          columns: 12,
        }),
      );
      changed = true;
    });
  });
  if (changed) save(state);
  for (const b of state.tickets)
    if (b.state === "held" && b.expires <= now) b.state = "expired";
  return state;
}
function save(state: State) {
  localStorage.setItem(storageKey, JSON.stringify(state));
}
function snapshot(event: Show, tickets: Booking[]) {
  const seats: Record<string, string> = {};
  for (let r = 0; r < event.rows; r++)
    for (let n = 1; n <= event.columns; n++)
      seats[String.fromCharCode(65 + r) + n] = "free";
  for (const b of tickets) {
    if (b.event.id !== event.id || b.event.starts !== event.starts) continue;
    if (b.state === "held" || b.state === "confirmed")
      for (const label of b.labels)
        seats[label] = b.state === "held" ? "held" : "sold";
  }
  return { event, seats };
}

async function execute(path: string, body?: object, key?: string) {
  const now = Math.floor(Date.now() / 1000);
  const state = read(now);
  const { events, tickets } = state;
  if (path === "/events") return events.filter((e) => e.starts > now);
  if (path === "/bookings") return tickets;
  const [, kind, id, action] = path.split("/");
  if (kind === "events") {
    const event = events.find((e) => e.id === Number(id));
    if (!event || event.starts <= now) throw Error("This event has ended.");
    const map = snapshot(event, tickets);
    if (!action) return map;
    const previous = tickets.find((b) => b.id === key);
    if (previous) return previous;
    const labels = (body as { labels: string[] }).labels;
    if (
      !key ||
      action !== "holds" ||
      !labels.length ||
      labels.length > 6 ||
      new Set(labels).size !== labels.length ||
      labels.some((s) => map.seats[s] !== "free")
    )
      throw Error("Select up to six available seats.");
    const b: Booking = {
      id: key,
      event,
      labels,
      expires: Math.min(now + 300, event.starts),
      provider: "demo",
      state: "held",
      total: fare(event, labels.length).total,
    };
    tickets.unshift(b);
    save(state);
    return b;
  }
  const b = tickets.find((b) => b.id === id);
  if (!b) throw Error("Ticket not found in this browser.");
  if (action === "confirm") {
    if (b.state === "confirmed") return b;
    if (b.state !== "held")
      throw Error(
        "Your hold has expired or been released. Choose seats again.",
      );
    b.state = "confirmed";
  } else if (action === "cancel") {
    if (b.state === "confirmed") b.state = "refunded";
    else if (b.state === "held") b.state = "cancelled";
  } else throw Error("Ticket unavailable.");
  save(state);
  return b;
}

export function guestRequest(path: string, body?: object, key?: string) {
  const run = () => execute(path, body, key);
  // Coordinate a checkout with other tabs using this browser profile.
  return navigator.locks ? navigator.locks.request(storageKey, run) : run();
}
