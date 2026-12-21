import { useEffect, useState } from "react";
import { api, money } from "./api";
type Stats = { events: number; bookings: number; revenue: number };
export function Admin({ refresh }: { refresh: () => void }) {
  const [stats, setStats] = useState<Stats>(),
    [result, set] = useState("");
  function load() {
    api<Stats>("/admin/stats")
      .then(setStats)
      .catch((e) => set(e.message));
  }
  useEffect(load, []);
  return (
    <section className="history">
      <h1>Organizer dashboard</h1>
      {stats && (
        <p>
          {stats.events} events · {stats.bookings} paid bookings ·{" "}
          {money(stats.revenue)} net sales
        </p>
      )}
      <form
        className="panel"
        onSubmit={async (e) => {
          e.preventDefault();
          const f = e.currentTarget;
          const data = Object.fromEntries(new FormData(f));
          try {
            await api("/admin/events", {
              ...data,
              price: Number(data.price) * 100,
              starts: Date.parse(data.starts + "+05:30") / 1000,
            });
            refresh();
            load();
            f.reset();
            set("Event published.");
          } catch (e) {
            set((e as Error).message);
          }
        }}
      >
        <h2>Publish an event</h2>
        <label>
          Event name
          <input required name="name" />
        </label>
        <label>
          Category
          <select name="category">
            {["Movies", "Music", "Theatre", "Comedy", "Sports"].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <label>
          Venue
          <input name="venue" required />
        </label>
        <label>
          City
          <input name="city" required />
        </label>
        <label>
          Starts (IST)
          <input type="datetime-local" name="starts" required />
        </label>
        <label>
          Price per seat (₹)
          <input type="number" min={1} max={10000} name="price" required />
        </label>
        <button className="primary">Publish 96 seats</button>
        <p role="status">{result}</p>
      </form>
    </section>
  );
}
