export type Show = {
  id: number;
  name: string;
  starts: number;
  city: string;
  venue: string;
  language?: string | null;
  format?: string | null;
  category: string;
  rows: number;
  columns: number;
  price: number;
};
export type Booking = {
  id: string;
  event: Show;
  labels: string[];
  expires: number;
  total: number;
  state: string;
  provider: string;
};
export type Account = { email: string; token: string; admin: boolean };

export const guestMode = import.meta.env.MODE === "pages";
export const user = (): Account | null =>
  guestMode ? null : JSON.parse(sessionStorage.getItem("account") || "null");
export const money = (p: number) => "₹" + (p / 100).toLocaleString("en-IN");
export const date = (
  t: number,
  opts: Intl.DateTimeFormatOptions = {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  },
) =>
  new Date(t * 1000).toLocaleString("en-IN", {
    ...opts,
    timeZone: "Asia/Kolkata",
  });
export async function api<T>(
  path: string,
  body?: object,
  key?: string,
): Promise<T> {
  if (import.meta.env.MODE === "pages") {
    const { guestRequest } = await import("./guest");
    return (await guestRequest(path, body, key)) as T;
  }
  const token = user()?.token;
  const r = await fetch("/api" + path, {
    method: body ? "POST" : "GET",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: "Bearer " + token } : {}),
      ...(key ? { "Idempotency-Key": key } : {}),
    },
    body: JSON.stringify(body),
  });
  if (!r.ok) {
    if (r.status === 401 && token) {
      sessionStorage.removeItem("account");
      window.dispatchEvent(new Event("expired"));
    }
    const err = await r.json().catch(() => ({}));
    throw Error(
      typeof err.detail === "string"
        ? err.detail
        : err.detail?.[0]?.msg || "Something went wrong. Please try again.",
    );
  }
  return r.json();
}

type Proof = { razorpay_payment_id: string; razorpay_signature: string };
type Gateway = new (options: object) => { open: () => void };
declare global {
  interface Window {
    Razorpay?: Gateway;
  }
}
export async function pay(b: Booking) {
  const path = "/bookings/" + b.id;
  if (b.provider === "demo") {
    await new Promise((resolve) => setTimeout(resolve, 1800));
    return api<Booking>(path + "/confirm", {});
  }
  if (!window.Razorpay) {
    await new Promise<void>((resolve, reject) => {
      const s = document.createElement("script");
      s.src = "https://checkout.razorpay.com/v1/checkout.js";
      s.onload = () => resolve();
      s.onerror = () => reject(Error("Checkout could not load."));
      document.head.append(s);
    });
  }
  const order = await api<object>(path + "/order", {});
  return new Promise<Booking>((resolve, reject) => {
    new window.Razorpay!({
      ...order,
      currency: "INR",
      name: "SeatSync Test",
      modal: { ondismiss: () => reject(Error("Checkout closed.")) },
      handler: (p: Proof) =>
        api<Booking>(path + "/confirm", {
          payment_id: p.razorpay_payment_id,
          signature: p.razorpay_signature,
        }).then(resolve, reject),
    }).open();
  });
}
