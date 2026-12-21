import { useRef, useState } from "react";
import {
  CalendarDays,
  CalendarPlus,
  CheckCircle2,
  Download,
  MapPin,
  Ticket,
} from "lucide-react";
import { type Booking, date, money } from "./api";
import { Poster } from "./Poster";
import { movieInfo } from "./movies";
import "./ticket.css";

function download(file: Blob, name: string) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 60000);
}

function calendar(b: Booking) {
  const stamp = (d: Date) =>
    d
      .toISOString()
      .replace(/[-:]/g, "")
      .replace(/\.\d+Z$/, "Z");
  const escapeText = (text: string) =>
    text
      .replace(/\\/g, "\\\\")
      .replace(/\r\n?|\n/g, "\\n")
      .replace(/[,;]/g, "\\$&");
  // Fold long iCalendar properties without splitting a Unicode character.
  const encoder = new TextEncoder();
  function fold(s: string) {
    let line = "",
      out = "";
    for (const c of s) {
      if (encoder.encode(line + c).length > 75) {
        out += line + "\r\n";
        line = " ";
      }
      line += c;
    }
    return out + line;
  }
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//SeatSync//Tickets//EN",
    "BEGIN:VEVENT",
    "UID:" + b.id + "@seatsync",
    "DTSTAMP:" + stamp(new Date()),
    "DTSTART:" + stamp(new Date(b.event.starts * 1000)),
    "SUMMARY:" +
      escapeText(
        [b.event.name, b.event.language, b.event.format]
          .filter(Boolean)
          .join(" · ") + " (SeatSync demo)",
      ),
    "LOCATION:" + escapeText(b.event.venue + ", " + b.event.city),
    "DESCRIPTION:" +
      escapeText(
        "Seats " + b.labels.join(", ") + "\nDemo ticket only. No admission.",
      ),
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return new Blob([lines.map(fold).join("\r\n") + "\r\n"], {
    type: "text/calendar;charset=utf-8",
  });
}

export function DigitalTicket({ booking: b }: { booking: Booking }) {
  const ref = useRef<HTMLElement>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  const e = b.event;
  const code = "SS-" + b.id.replaceAll("-", "").slice(0, 10).toUpperCase();
  async function save() {
    if (!ref.current) return;
    setSaving(true);
    setError(false);
    try {
      const [{ toBlob }] = await Promise.all([
        import("html-to-image"),
        document.fonts.ready,
      ]);
      const file = await toBlob(ref.current, {
        pixelRatio: 3,
        backgroundColor: "#fbfbfe",
        skipFonts: true,
      });
      if (!file) throw new Error();
      download(file, code + ".png");
    } catch {
      setError(true);
    } finally {
      setSaving(false);
    }
  }
  return (
    <>
      <article aria-label="Digital ticket" className="digital-ticket" ref={ref}>
        <div className="ticket-art">
          <Poster
            category={e.category}
            title={e.name}
            variant={e.id === 4 ? 1 : 0}
          />
          <div className="ticket-brand">
            <Ticket size={22} />
            SeatSync
          </div>
          <span className="ticket-status">
            <CheckCircle2 size={16} />
            Confirmed
          </span>
        </div>
        <div className="ticket-info">
          <small>{movieInfo(e)}</small>
          <h1>{e.name}</h1>
          <p>
            <CalendarDays />
            {date(e.starts, {
              weekday: "short",
              day: "numeric",
              month: "short",
              year: "numeric",
            })}{" "}
            ·{" "}
            {date(e.starts, {
              hour: "numeric",
              minute: "2-digit",
              hour12: true,
            })}{" "}
            IST
          </p>
          <p>
            <MapPin />
            {e.venue}, {e.city}
          </p>
          <div className="seat-list" aria-label="Seats">
            {b.labels.map((s) => (
              <strong key={s}>{s}</strong>
            ))}
          </div>
        </div>
        <div className="ticket-stub">
          <div>
            <small>Booking reference</small>
            <strong>{code}</strong>
          </div>
          <div>
            <small>Total</small>
            <strong>{money(b.total)}</strong>
          </div>
        </div>
        <p className="ticket-disclaimer">Demo ticket · Not valid for entry</p>
      </article>
      <div className="ticket-tools">
        <button className="primary" disabled={saving} onClick={save}>
          <Download size={17} />
          {saving ? "Saving…" : "Save ticket"}
        </button>
        <button
          className="calendar"
          onClick={() => download(calendar(b), code + ".ics")}
        >
          <CalendarPlus size={17} />
          Add to calendar
        </button>
      </div>
      {error && (
        <p role="alert">
          Couldn’t save the image. Your booking is still in My tickets.
        </p>
      )}
    </>
  );
}
