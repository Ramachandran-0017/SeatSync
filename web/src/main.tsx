import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowLeft,
  ChevronDown,
  LogOut,
  MapPin,
  Search,
  Ticket as TicketIcon,
  X,
} from "lucide-react";
import { Account, api, Booking, Show, user, guestMode } from "./api";
import { Discover } from "./Discover";
import { History, Picker, Ticket } from "./Booking";
import { Admin } from "./Admin";
import { screenings } from "./movies";
import "@fontsource-variable/manrope";
import "./style.css";

function Login({
  close,
  done,
}: {
  close: () => void;
  done: (u: Account) => void;
}) {
  const [register, swap] = useState(false),
    [error, fail] = useState(""),
    [busy, setBusy] = useState(false);
  const el = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    el.current?.showModal();
  }, []);
  return (
    <dialog ref={el} onCancel={close}>
      <button
        className="absolute top-4 right-4"
        onClick={close}
        aria-label="Close"
      >
        <X />
      </button>
      <h2>{register ? "Create account" : "Sign in"}</h2>
      <p>Manage your seats and tickets in one place.</p>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          fail("");
          try {
            done(
              await api<Account>(
                register ? "/auth/register" : "/auth/login",
                Object.fromEntries(new FormData(e.currentTarget)),
              ),
            );
          } catch (e) {
            fail((e as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <label>
          Email
          <input name="email" required type="email" autoComplete="email" />
        </label>
        <label>
          Password
          <input
            name="password"
            required
            minLength={8}
            maxLength={128}
            type="password"
            placeholder="At least 8 characters"
            autoComplete={register ? "new-password" : "current-password"}
          />
        </label>
        {error && <p role="alert">{error}</p>}
        <button className="primary w-full" disabled={busy}>
          {register ? "Create account" : "Sign in"}
        </button>
      </form>
      <button
        className="link"
        onClick={() => {
          swap(!register);
          fail("");
        }}
      >
        {register ? "Already registered? Sign in" : "New here? Create account"}
      </button>
    </dialog>
  );
}
type Page = "home" | "history" | "admin" | Show | Booking;
function App() {
  const [account, setAccount] = useState(user),
    [shows, store] = useState<Show[]>(),
    [page, setPage] = useState<Page>("home");
  const [error, fail] = useState(""),
    [pending, ask] = useState<(() => void) | null>(null);
  const [q, query] = useState(""),
    [city, choose] = useState("");
  function load() {
    fail("");
    api<Show[]>("/events")
      .then(store)
      .catch((e) => fail(e.message));
  }
  function enter(fn: () => void) {
    if (guestMode || user()) fn();
    else ask(() => fn);
  }
  function goto(next: Page) {
    setPage(next);
    window.scrollTo(0, 0);
  }
  function home() {
    query("");
    goto("home");
    load();
  }
  function logout() {
    sessionStorage.removeItem("account");
    setAccount(null);
    home();
  }
  useEffect(() => {
    load();
    window.addEventListener("expired", logout);
    return () => window.removeEventListener("expired", logout);
  }, []);
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only">
        Skip to content
      </a>
      <header>
        <nav className="wrap">
          <button className="logo" onClick={home}>
            <img
              src={import.meta.env.BASE_URL + "ticket.svg"}
              width="36"
              alt=""
            />
            SeatSync
          </button>
          <label className="search">
            <Search size={19} />
            <input
              type="search"
              aria-label="Search events"
              value={q}
              placeholder="Search movies, events or venues"
              onChange={(e) => {
                query(e.target.value);
                if (page !== "home") goto("home");
              }}
            />
          </label>
          <div className="grow" />
          <label className="city">
            <MapPin size={17} />
            <select
              value={city}
              aria-label="City"
              onChange={(e) => {
                choose(e.target.value);
                goto("home");
              }}
            >
              <option value="">All cities</option>
              {[...new Set(shows?.map((s) => s.city))].map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
            <ChevronDown size={14} />
          </label>
          <button className="my" onClick={() => enter(() => goto("history"))}>
            <TicketIcon size={19} />
            My tickets
          </button>
          {account?.admin && (
            <button onClick={() => goto("admin")}>Admin</button>
          )}
          {guestMode ? null : account ? (
            <button
              className="out"
              title={account.email}
              aria-label="Sign out"
              onClick={logout}
            >
              <LogOut size={18} />
            </button>
          ) : (
            <button className="primary" onClick={() => ask(() => () => {})}>
              Sign in
            </button>
          )}
        </nav>
      </header>
      {guestMode && (
        <div className="guest-note">
          Guest demo · Tickets are saved only in this browser. No real payments.
        </div>
      )}
      <main id="main" className="wrap">
        {page !== "home" && (
          <button className="back" onClick={home}>
            <ArrowLeft size={17} /> All events
          </button>
        )}
        {error ? (
          <div className="empty">
            {error} <button onClick={load}>Retry</button>
          </div>
        ) : !shows ? (
          <div className="empty">Loading events…</div>
        ) : page === "home" ? (
          <Discover
            q={q}
            shows={shows.filter(
              (s) =>
                (!city || s.city === city) &&
                !(
                  s.category === "Movies" &&
                  ["Orbit Nine", "Monsoon Bay", "Night Run"].includes(s.name)
                ),
            )}
            open={goto}
          />
        ) : page === "admin" ? (
          <Admin refresh={load} />
        ) : page === "history" ? (
          <History open={goto} />
        ) : "labels" in page ? (
          <Ticket b={page} done={goto} back={home} />
        ) : (
          <Picker
            key={page.id}
            event={page}
            times={screenings(shows, page)}
            switchTime={setPage}
            enter={enter}
            done={goto}
          />
        )}
      </main>
      <footer className="wrap">
        SeatSync · Demo events · Times in IST
        {guestMode ? (
          <a href="https://github.com/Ramachandran-0017/SeatSync">
            View source
          </a>
        ) : (
          <a href="/docs">API documentation</a>
        )}
      </footer>
      {pending && (
        <Login
          close={() => ask(null)}
          done={(u) => {
            sessionStorage.setItem("account", JSON.stringify(u));
            setAccount(u);
            ask(null);
            pending();
          }}
        />
      )}
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
