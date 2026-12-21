import { useId } from "react";
import { MoviePoster } from "./MoviePoster";
import { MicVocal, Drama, Volleyball } from "lucide-react";
const series = (n: number) => Array.from({ length: n }, (_, i) => i);
const rand = (n: number) => Math.abs(Math.sin(n * 536.77) * 1009) % 1;
const palettes = [
  [
    "#201654",
    "#8342bd",
    "#ff7489",
    "#ffba63",
    "#fff3af",
    "#fe6381",
    "#a44398",
    "#673284",
    "#391e66",
    "#201647",
  ],
  [
    "#07183c",
    "#0b51aa",
    "#33d5e6",
    "#b0f5de",
    "#fffbbc",
    "#74eaff",
    "#2f95c6",
    "#175b99",
    "#103177",
    "#0c164c",
  ],
];
export function Poster({
  category,
  variant = 0,
  title = "",
}: {
  category: string;
  variant?: number;
  title?: string;
}) {
  const uid = useId().replaceAll(":", "");
  if (category === "Movies") return <MoviePoster title={title} />;
  const p = palettes[variant % 2];
  const ref = (part: string) => "url(#" + uid + part + ")";
  const type = category === "Comedy" ? 0 : category === "Theatre" ? 1 : 2;
  const [bg, fg, ink] = [
    ["#ffb238", "#ff6332", "#30134c"],
    ["#e94563", "#871343", "#320d3d"],
    ["#24b698", "#116c7d", "#06274b"],
  ][type];
  const Mark = [MicVocal, Drama, Volleyball][type];
  return (
    <svg
      aria-hidden="true"
      className="poster"
      viewBox="0 0 860 420"
      preserveAspectRatio="xMidYMid slice"
    >
      <defs>
        <linearGradient id={uid + "sky"} x2="0" y2="1">
          {[0, 1, 2, 3].map((n) => (
            <stop key={n} offset={[0, 0.34, 0.55, 0.73][n]} stopColor={p[n]} />
          ))}
        </linearGradient>
        <linearGradient id={uid + "sun"} x2="0" y2="1">
          <stop stopColor={p[4]} />
          <stop offset="1" stopColor={p[5]} />
        </linearGradient>
        <linearGradient id={uid + "lake"} x2="0" y2="1">
          <stop stopColor={p[2]} />
          <stop offset="1" stopColor={p[8]} />
        </linearGradient>
        <pattern
          id={uid + "dot"}
          width="8"
          height="8"
          patternUnits="userSpaceOnUse"
        >
          <circle cx="4" cy="4" r="1.3" fill={ink} />
        </pattern>
      </defs>
      {category === "Music" ? (
        <>
          <rect width="860" height="420" fill={ref("sky")} />
          {series(140).map((i) => (
            <circle
              key={i}
              cx={rand(i) * 860}
              cy={rand(i + 21) * 180}
              r={rand(i + 109) * 1.6}
              fill="white"
              opacity={rand(i + 13)}
            />
          ))}
          <path
            d="M277 92l100-45-95 45zM727 90l60-26-55 26z"
            fill="#fff"
            opacity=".8"
          />
          <circle cx="514" cy="203" r="129" fill={p[3]} opacity=".13" />
          <circle cx="514" cy="203" r="108" fill={ref("sun")} />
          {series(12).map((i) => (
            <path
              key={i}
              d={
                "M" + (424 - i * 3) + " " + (188 + i * 7) + "h" + (180 + i * 5)
              }
              stroke={p[2]}
              strokeWidth={i * 0.42}
            />
          ))}
          {series(4).map((n) => (
            <path
              key={n}
              fill={p[6 + n]}
              d={
                "M0 420 " +
                series(90)
                  .map((i) => {
                    const x = i * 10;
                    return (
                      "L" +
                      x +
                      " " +
                      (258 +
                        26 * n -
                        Math.min(230, Math.abs(x - 510)) * (0.22 + 0.11 * n) -
                        rand(i + n * 6) * 13 +
                        Math.sin(i * 0.36 + n) * 16 +
                        Math.sin(i * 0.14) * 12)
                    );
                  })
                  .join(" ") +
                "V420Z"
              }
            />
          ))}
          <path
            d="M390 302H650L570 324L751 405L799 420H133L455 325Z"
            fill={ref("lake")}
          />
          {series(70).map((i) => (
            <rect
              key={i}
              x={503 + (rand(i + 62) - 0.5) * (50 + i * 2)}
              y={302 + i * 1.72}
              width={rand(i + 11) * 50}
              height={1 + rand(i) * 2}
              rx="2"
              fill={p[4]}
              opacity={0.9 - i / 90}
            />
          ))}
          <path
            fill={p[9]}
            d="M0 201L300 315 463 336 219 381 447 420H0ZM860 222L654 300 547 318 700 353 601 373 780 420H860Z"
          />
          {series(80).map((i) => {
            const x = i < 40 ? i * 11 : 1180 - i * 8;
            const y = x < 500 ? 235 + x * 0.25 : 310 - (x - 614) * 0.28;
            const s = 0.2 + rand(i) * 1.2;
            return (
              <path
                key={i}
                transform={"translate(" + x + " " + y + ") scale(" + s + ")"}
                fill={p[9]}
                d="M0 -80L-7 -53 -4 -55 -11 -37 -6 -39 -15 -19 -6 -22 -18 0H18L6 -22 15 -19 6 -39 11 -37 4 -55 7 -53Z"
              />
            );
          })}
          {series(5).map((i) => (
            <path
              key={i}
              d="M0 0q7 0 10 5q3 -7 11 -9q-7 4 -10 12z"
              transform={
                "translate(" +
                (560 + i * 24) +
                " " +
                (135 + Math.sin(i * 1.5) * 16 - i * 8) +
                ")"
              }
              fill={p[9]}
            />
          ))}
        </>
      ) : (
        <>
          <rect width="860" height="420" fill={bg} />
          {series(19).map((i) => (
            <path
              key={i}
              transform={"rotate(" + (i * 360) / 19 + " 470 208)"}
              d="M470 208L416 -360H536Z"
              fill={fg}
              opacity=".63"
            />
          ))}
          <rect width="860" height="420" fill={ref("dot")} opacity=".26" />
          <circle cx="470" cy="210" r="158" fill={ink} />
          <circle
            cx="460"
            cy="195"
            r="152"
            stroke={ink}
            strokeWidth="6"
            fill={type === 1 ? "#ffb2ad" : "#fff1bc"}
          />
          <Mark
            x="340"
            y="78"
            width="240"
            height="240"
            stroke={ink}
            strokeWidth={1.5}
            transform="rotate(-15 460 195)"
          />
          {[
            [222, 123],
            [688, 193],
            [257, 332],
            [632, 68],
            [730, 312],
          ].map(([x, y], i) => (
            <path
              key={i}
              transform={"translate(" + x + " " + y + ")"}
              fill="#fff6ca"
              d="M0 -46Q4 -4 30 0Q4 4 0 46Q-4 4 -30 0Q-4 -4 0 -46Z"
            />
          ))}
        </>
      )}
    </svg>
  );
}
