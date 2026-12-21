import { fare } from "./pricing";
import { DigitalTicket } from "./DigitalTicket";
import { movieInfo } from "./movies";
import { useEffect, useState, useRef } from "react";
import { Check, Clock3, MapPin } from "lucide-react";
import { api, Booking, date, money, pay, Show, guestMode } from "./api";
function Processing({ amount }: { amount: number }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const modal = ref.current!;
    modal.showModal();
    return () => modal.close();
  }, []);
  return (
    <dialog
      className="processing"
      aria-label="Processing payment"
      ref={ref}
      onCancel={(e) => e.preventDefault()}
    >
      <div role="status">
        <div className="payment-spinner" />
        <h2>Processing payment</h2>
        <strong>{money(amount)}</strong>
        <p>Confirming your seats…</p>
        <small>Demo only · No money will be charged</small>
      </div>
    </dialog>
  );
}
type Snapshot = { seats: Record<string, string> };
export function Picker({
  event,
  times,
  switchTime,
  enter,
  done,
}: {
  event: Show;
  times: Show[];
  switchTime: (e: Show) => void;
  enter: (fn: () => void) => void;
  done: (b: Booking) => void;
}) {
  const [live, setLive] = useState(false),
    [seats, setSeats] = useState<Snapshot["seats"]>({}),
    [chosen, choose] = useState<string[]>([]);
  const [busy, setBusy] = useState(0),
    [error, fail] = useState(""),
    [key, newKey] = useState(crypto.randomUUID());
  const { total } = fare(event, chosen.length);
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
    setBusy(total);
    fail("");
    try {
      const booking = await api<Booking>(
        "/events/" + event.id + "/holds",
        { labels: chosen },
        key,
      );
      // Only finalize the exact simulated total the visitor agreed to.
      if (
        booking.provider === "demo" &&
        booking.state === "held" &&
        booking.total === total
      ) {
        try {
          done(await pay(booking));
        } catch {
          done(booking);
        }
      } else done(booking);
    } catch (e) {
      fail((e as Error).message);
    } finally {
      setBusy(0);
    }
  }
  return (
    <section className="columns">
      {busy > 0 && <Processing amount={busy} />}
      <div className="panel map">
        <div className="flex items-center justify-between">
          <h2>Choose seats</h2>
          <small className="live">
            {guestMode ? "Guest demo" : live ? "● Live" : "Refreshing"}
          </small>
        </div>
        {event.category === "Movies" && (
          <div className="show-picker">
            <div>
              <strong>{event.name}</strong> ·{" "}
              {date(event.starts, {
                weekday: "short",
                day: "numeric",
                month: "short",
              })}
            </div>
            <div className="show-times" role="group" aria-label="Showtimes">
              {times.map((show) => (
                <button
                  key={show.id}
                  aria-pressed={event.id === show.id}
                  disabled={!!busy}
                  onClick={() => switchTime(show)}
                >
                  {date(show.starts, {
                    hour: "numeric",
                    minute: "2-digit",
                    hour12: true,
                  })}
                </button>
              ))}
            </div>
          </div>
        )}
        <div className="legend">
          {["Available", "Selected", "Held", "Sold"].map((s, i) => (
            <span key={i}>
              <i className={["free", "selected", "held", "sold"][i]} />
              {s}
            </span>
          ))}
        </div>
        <div className="stage">
          {event.category === "Movies" ? "Screen" : "Stage"}
        </div>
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
                      disabled={seats[s] !== "free" || !!busy}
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
        <Summary event={event} labels={chosen} total={total} />
        <button
          className="primary w-full"
          disabled={!chosen.length || !!busy}
          onClick={() => enter(reserve)}
        >
          {busy
            ? "Processing…"
            : total
              ? "Pay " + money(total)
              : "Select seats"}
        </button>
        <p className="note">Simulated payment · No money will be charged.</p>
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
  const bill = fare(event, labels.length);
  return (
    <>
      <small>{movieInfo(event)}</small>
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
      {bill.component > 0 && bill.total === total && (
        <div className="fare-lines">
          <div>
            <span>
              {labels.length} × {money(event.price)}
            </span>
            <span>{money(bill.subtotal)}</span>
          </div>
          {["CGST", "SGST"].map((tax) => (
            <div key={tax}>
              <span>
                {tax} ({bill.percent}%)
              </span>
              <span>{money(bill.component)}</span>
            </div>
          ))}
        </div>
      )}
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
    [busy, wait] = useState(false);
  const [processing, processPayment] = useState(false);
  const left = Math.max(0, b.expires - Math.floor(now / 1000)),
    held = b.state === "held";
  useEffect(() => {
    if (!held) return;
    const t = setInterval(() => tick(Date.now()), 1000);
    return () => clearInterval(t);
  }, [held]);
  async function run(cancel = false) {
    if (
      cancel &&
      !held &&
      !window.confirm("Cancel this booking and release your seats?")
    )
      return;
    wait(true);
    processPayment(!cancel && b.provider === "demo");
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
      processPayment(false);
    }
  }
  if (b.state === "confirmed")
    return (
      <section className="ticket-view">
        <DigitalTicket booking={b} />
        <button className="cancel" disabled={busy} onClick={() => run(true)}>
          Cancel booking
        </button>
        {err && <p role="alert">{err}</p>}
      </section>
    );
  return (
    <section className="panel pass">
      {processing && <Processing amount={b.total} />}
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
            Ticket{" "}
            {b.state === "refunded" && b.provider === "demo"
              ? "cancelled"
              : b.state}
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
            {busy ? "Processing…" : "Pay " + money(b.total)}
          </button>
          <p className="note">Simulated payment · No money will be charged.</p>
        </>
      ) : null}
      {held && (
        <button className="cancel" disabled={busy} onClick={() => run(true)}>
          Release seats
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
            {b.event.language && (
              <div>
                {movieInfo(b.event)} · {b.event.city}
              </div>
            )}
            {date(b.event.starts)} · {b.labels.join(", ")}
          </div>
          <small>
            {b.state === "refunded" && b.provider === "demo"
              ? "cancelled"
              : b.state}
          </small>
        </button>
      ))}
    </section>
  );
}
