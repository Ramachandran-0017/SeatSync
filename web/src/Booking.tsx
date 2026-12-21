import { useEffect, useState } from "react";
import { Check, Clock3, MapPin } from "lucide-react";
import { api, Booking, date, money, pay, Show, guestMode } from "./api";
type Snapshot = { seats: Record<string, string> };
export function Picker({
  event,
  enter,
  done,
}: {
  event: Show;
  enter: (fn: () => void) => void;
  done: (b: Booking) => void;
}) {
  const [live, setLive] = useState(false),
    [seats, setSeats] = useState<Snapshot["seats"]>({}),
    [chosen, choose] = useState<string[]>([]);
  const [busy, setBusy] = useState(false),
    [error, fail] = useState(""),
    [key, newKey] = useState(crypto.randomUUID());
  useEffect(() => {
    let off = false,
      ws: WebSocket,
      timer: number;
    function update(data: Snapshot) {
      if (off || !data.seats) return;
      setSeats(data.seats);
      choose((old) => old.filter((s) => data.seats[s] === "free"));
    }
    function connect() {
      ws = new WebSocket(
        (location.protocol === "https:" ? "wss:" : "ws:") +
          "//" +
          location.host +
          "/ws/events/" +
          event.id,
      );
      ws.onmessage = (m) => {
        setLive(true);
        update(JSON.parse(m.data));
      };
      ws.onclose = () => {
        if (off) return;
        setLive(false);
        timer = window.setTimeout(connect, 3000);
      };
    }
    const refresh = () =>
      api<Snapshot>("/events/" + event.id)
        .then(update)
        .catch((e) => fail(e.message));
    refresh();
    if (guestMode) {
      const interval = window.setInterval(refresh, 1000);
      window.addEventListener("storage", refresh);
      return () => {
        off = true;
        window.clearInterval(interval);
        window.removeEventListener("storage", refresh);
      };
    }
    connect();
    const fallback = setInterval(() => {
      if (ws.readyState !== WebSocket.OPEN) refresh();
    }, 4000);
    return () => {
      off = true;
      clearTimeout(timer);
      clearInterval(fallback);
      ws.close();
    };
  }, [event.id]);
  function select(s: string) {
    fail("");
    newKey(crypto.randomUUID());
    if (chosen.includes(s)) choose(chosen.filter((x) => x !== s));
    else if (chosen.length < 6) choose([...chosen, s]);
    else fail("Select up to six seats at a time.");
  }
  async function reserve() {
    setBusy(true);
    fail("");
    try {
      done(
        await api<Booking>(
          "/events/" + event.id + "/holds",
          { labels: chosen },
          key,
        ),
      );
    } catch (e) {
      fail((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="columns">
      <div className="panel map">
        <div className="flex items-center justify-between">
          <h2>Choose seats</h2>
          <small className="live">
            {guestMode ? "Guest demo" : live ? "● Live" : "Refreshing"}
          </small>
        </div>
        <div className="legend">
          {["Available", "Selected", "Held", "Sold"].map((s, i) => (
            <span key={i}>
              <i className={["free", "selected", "held", "sold"][i]} />
              {s}
            </span>
          ))}
        </div>
        <div className="stage">Stage</div>
        <div className="chairs">
          {Array.from({ length: event.rows }, (_, i) => {
            const row = String.fromCharCode(65 + i);
            return (
              <div className="row" key={row}>
                <b>{row}</b>
                {Array.from({ length: event.columns }, (_, j) => {
                  const s = row + (j + 1);
                  return (
                    <button
                      key={s}
                      aria-label={s}
                      aria-pressed={chosen.includes(s)}
                      disabled={seats[s] !== "free" || busy}
                      onClick={() => select(s)}
                      className={
                        (chosen.includes(s) ? "selected" : seats[s] || "sold") +
                        (j === Math.floor(event.columns / 2) ? " aisle" : "")
                      }
                    >
                      {j + 1}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
      <aside className="panel">
        <Summary
          event={event}
          labels={chosen}
          total={event.price * chosen.length}
        />
        <button
          className="primary w-full"
          disabled={!chosen.length || busy}
          onClick={() => enter(reserve)}
        >
          {busy ? "Reserving…" : "Reserve seats"}
        </button>
        <p className="note">
          Your seats will be held for up to five minutes during checkout.
        </p>
        {error && <p role="alert">{error}</p>}
      </aside>
    </section>
  );
}

function Summary({
  event,
  labels,
  total,
}: {
  event: Show;
  labels: string[];
  total: number;
}) {
  return (
    <>
      <small>{event.category}</small>
      <h2>{event.name}</h2>
      <p>{date(event.starts)} IST</p>
      <div className="flex items-center gap-1 mt-1">
        <MapPin size={15} />
        {event.venue}, {event.city}
      </div>
      <div className="split">
        <span>Seats</span>
        <strong>{labels.join(", ") || "None selected"}</strong>
      </div>
      <div className="split total">
        Total<strong>{money(total)}</strong>
      </div>
    </>
  );
}

export function Ticket({
  b,
  done,
  back,
}: {
  b: Booking;
  done: (b: Booking) => void;
  back: () => void;
}) {
  const [now, tick] = useState(Date.now()),
    [err, fail] = useState(""),
    [busy, wait] = useState(false),
    [qr, image] = useState("");
  const left = Math.max(0, b.expires - Math.floor(now / 1000)),
    held = b.state === "held";
  useEffect(() => {
    const t = setInterval(() => tick(Date.now()), 1000);
    let url = "",
      closed = false;
    if (b.state === "confirmed")
      api<Blob>("/bookings/" + b.id + "/qr")
        .then((data) => {
          if (!closed) {
            url = URL.createObjectURL(data);
            image(url);
          }
        })
        .catch((e) => fail(e.message));
    return () => {
      closed = true;
      clearInterval(t);
      if (url) URL.revokeObjectURL(url);
    };
  }, [b]);
  async function run(cancel = false) {
    if (
      cancel &&
      !held &&
      !window.confirm("Cancel this ticket and refund the test payment?")
    )
      return;
    wait(true);
    fail("");
    try {
      const next = await (cancel
        ? api<Booking>("/bookings/" + b.id + "/cancel", {})
        : pay(b));
      if (cancel && held) back();
      else done(next);
    } catch (e) {
      fail((e as Error).message);
    } finally {
      wait(false);
    }
  }
  return (
    <section className="panel pass">
      <div className="headline">
        {held ? (
          <>
            <Clock3 size={19} />
            {left
              ? "Seats held for " +
                Math.floor(left / 60) +
                ":" +
                String(left % 60).padStart(2, "0")
              : "Hold expired"}
          </>
        ) : (
          <>
            <Check size={19} />
            Ticket {b.state}
          </>
        )}
      </div>
      <Summary event={b.event} total={b.total} labels={b.labels} />
      {held && left > 0 ? (
        <>
          <button
            className="primary w-full"
            disabled={busy}
            onClick={() => run()}
          >
            {busy
              ? "Processing…"
              : b.provider === "demo"
                ? "Confirm demo payment"
                : "Pay with Razorpay Test"}
          </button>
          <p className="note">Test checkout · No real money will be charged.</p>
        </>
      ) : null}
      {b.state === "confirmed" && qr && (
        <div className="text-center">
          <img className="w-44 mx-auto" alt="Admission QR code" src={qr} />
          <a download={"SeatSync-" + b.id + ".png"} href={qr}>
            Download QR ticket
          </a>
        </div>
      )}
      {(held || b.state === "confirmed") && (
        <button className="cancel" disabled={busy} onClick={() => run(true)}>
          {held ? "Release seats" : "Cancel and refund"}
        </button>
      )}
      {err && <p role="alert">{err}</p>}
    </section>
  );
}

export function History({ open }: { open: (b: Booking) => void }) {
  const [items, set] = useState<Booking[]>(),
    [err, fail] = useState("");
  useEffect(() => {
    api<Booking[]>("/bookings")
      .then(set)
      .catch((e) => fail(e.message));
  }, []);
  return (
    <section className="history">
      <h1>My tickets</h1>
      {err ||
        (!items
          ? "Loading tickets…"
          : !items.length
            ? "Your reservations and tickets will appear here."
            : "")}
      {items?.map((b) => (
        <button
          key={b.id}
          className="panel flex justify-between items-center gap-3"
          onClick={() => open(b)}
        >
          <div>
            <h3>{b.event.name}</h3>
            {date(b.event.starts)} · {b.labels.join(", ")}
          </div>
          <small>{b.state}</small>
        </button>
      ))}
    </section>
  );
}
