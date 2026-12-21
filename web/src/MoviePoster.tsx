import { useId } from "react";

const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const random = (n: number) => Math.abs(Math.sin(n * 45.7) * 644.45) % 1;

export function MoviePoster({ title }: { title: string }) {
  const uid = useId().replace(/:/g, "");
  const fill = (key: string) => "url(#" + uid + key + ")";
  const coast = title === "Monsoon Bay",
    road = title === "Night Run";
  const colors = coast
    ? ["#084860", "#239b9b", "#ffbf84"]
    : road
      ? ["#1c103d", "#892561", "#ff6638"]
      : ["#080d32", "#313072", "#e47175"];
  return (
    <svg
      className="poster"
      aria-hidden="true"
      viewBox="0 0 860 420"
      preserveAspectRatio="xMidYMid slice"
    >
      <defs>
        <linearGradient id={uid + "sky"} x2="0" y2="1">
          <stop stopColor={colors[0]} />
          <stop offset=".48" stopColor={colors[1]} />
          <stop offset=".77" stopColor={colors[2]} />
        </linearGradient>
        <radialGradient id={uid + "planet"} cx=".22" cy=".1" r=".95">
          <stop stopColor="#fff7bd" />
          <stop offset=".25" stopColor="#ffbd68" />
          <stop offset=".54" stopColor="#e76459" />
          <stop offset=".74" stopColor="#8a3662" />
          <stop offset="1" stopColor="#29174a" />
        </radialGradient>
        <linearGradient id={uid + "sea"} x2="0" y2="1">
          <stop stopColor="#ffd199" />
          <stop offset=".25" stopColor="#41b4ab" />
          <stop offset="1" stopColor="#06445b" />
        </linearGradient>
      </defs>
      <rect width="860" height="420" fill={fill("sky")} />
      {range(150).map((i) => (
        <circle
          key={i}
          cx={860 * random(i)}
          cy={270 * random(i + 57)}
          r={0.5 + random(i + 15)}
          opacity={random(i + 8)}
          fill="white"
        />
      ))}
      {coast ? (
        <>
          <circle cx="450" cy="225" r="95" fill="#ffe2a1" />
          <path
            fill="#4e888a"
            d="M0 188L187 215 241 192 307 228 378 243 471 277 620 234 782 244 860 209V332H0Z"
          />
          <rect y="271" width="860" height="150" fill={fill("sea")} />
          {range(55).map((i) => (
            <rect
              key={i}
              x={400 + random(i) * 94}
              y={272 + i * 2.7}
              width={random(i + 7) * 75}
              height="2"
              rx="1"
              fill="#fff5ba"
              opacity={0.9 - i / 72}
            />
          ))}
          <g transform="translate(578,142)">
            <path d="M-28 139L-15 0H15L28 139Z" fill="#fff0cf" />
            <path
              d="M-18 23H18L21 55H-21ZM-23 81H23L26 111H-26Z"
              fill="#ed6950"
            />
            <path
              fill="#12334b"
              d="M-24 4V-5H-17V-34H-24L0 -55 24 -34H17V-5H24V4Z"
            />
            <path d="M-12 -29H12V-9H-12Z" fill="#fff9ad" />
            <path
              d="M-10 -26L-330 -88V9L-10 -13Z"
              fill="#fff9b0"
              opacity=".28"
            />
          </g>
          <path
            d="M460 320L540 265 601 258 669 272 860 185V420H522L648 373 575 346Z"
            fill="#082e40"
          />
          {range(6).map((i) => (
            <path
              key={i}
              transform={
                "translate(" +
                (359 + i * 22) +
                " " +
                (125 + 22 * Math.sin(i)) +
                ")"
              }
              d="M0 0Q8 -1 14 4Q18 -5 29 -7Q20 -3 15 9Z"
              fill="#07334a"
            />
          ))}
        </>
      ) : road ? (
        <>
          <circle cx="516" cy="200" r="124" fill="#ffcb6f" />
          {range(9).map((i) => (
            <rect
              key={i}
              x="389"
              y={175 + 13 * i}
              width="255"
              height={2 + i}
              fill="#ff6a42"
            />
          ))}
          {range(34).map((i) => {
            const x = i * 27;
            const h =
              50 + random(i) * 145 * Math.min(1, Math.abs(520 - x) / 150);
            return (
              <g key={i} transform={"translate(" + x + " " + (318 - h) + ")"}>
                <rect
                  width="30"
                  height={h}
                  fill={i % 2 ? "#281443" : "#401841"}
                />
                <path
                  stroke="#ff8569"
                  strokeWidth="4"
                  strokeDasharray="4 11"
                  d={"M7 9v" + (h - 10) + "M16 9v" + h}
                />
              </g>
            );
          })}
          <path fill="#140f2b" d="M0 301H860V420H0Z" />
          <path d="M460 301L118 420H183ZM577 301L831 420H883Z" fill="#ff7353" />
          <g transform="translate(510,277)">
            <path
              d="M-124 76V21L-94 8 -66 -28H66L94 8 124 21V76Z"
              fill="#120e27"
              stroke="#ff9f60"
              strokeWidth="4"
            />
            <path d="M-83 7L-61 -20H61L83 7Z" fill="#842d65" />
            <path
              d="M-114 29H-31M31 29H114"
              stroke="#ff205d"
              strokeWidth="16"
            />
            <path d="M-114 29H-31M31 29H114" stroke="#fff29e" strokeWidth="4" />
            <rect x="-19" y="48" width="38" height="13" fill="#ffe4a7" />
          </g>
        </>
      ) : (
        <>
          <g transform="translate(520 184) rotate(-19)">
            <ellipse
              rx="232"
              ry="39"
              fill="none"
              stroke="#ffc27f"
              strokeWidth="20"
              opacity=".65"
            />
            <circle r="122" fill={fill("planet")} />
            {[210, 220, 224, 233, 241, 250].map((r, i) => (
              <path
                key={r}
                d={
                  "M-" +
                  r +
                  " 0a" +
                  r +
                  " " +
                  r * 0.18 +
                  " 0 0 0 " +
                  2 * r +
                  " 0"
                }
                stroke={i % 2 ? "#ffe9b0" : "#ffab76"}
                strokeWidth={i === 2 ? 12 : 2}
                fill="none"
              />
            ))}
          </g>
          <circle cx="726" cy="86" r="21" fill={fill("planet")} />
          <path
            fill="#562558"
            d="M0 287L107 181 243 300 348 224 457 306 554 279 636 318 779 236 860 262V420H0Z"
          />
          <path
            d="M0 232L242 356 413 307 568 332 749 287 860 182V420H0Z"
            fill="#251948"
          />
          <path
            d="M0 331L314 366 484 340 580 361 702 327 860 291V420H0Z"
            fill="#0e112f"
          />
          <g transform="translate(502 310) rotate(13)">
            <path
              fill="#ffc892"
              d="M-7 5L0 -60 7 5 37 24 5 20 0 30 -5 20 -37 24Z"
            />
            <path fill="#f56848" d="M-5 21L0 72 5 21Z" />
          </g>
        </>
      )}
    </svg>
  );
}
