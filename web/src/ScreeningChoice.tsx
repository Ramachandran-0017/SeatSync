import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { date, money, type Show } from "./api";

const fields = ["City", "Language", "Format", "Cinema", "Date"] as const;
type Field = (typeof fields)[number];
function value(e: Show, field: Field) {
  switch (field) {
    case "City":
      return e.city;
    case "Language":
      return e.language ?? "";
    case "Format":
      return e.format ?? "";
    case "Cinema":
      return e.venue;
    case "Date":
      return date(e.starts, {
        weekday: "short",
        day: "numeric",
        month: "short",
        year: "numeric",
      });
  }
}
export function ScreeningChoice({
  shows,
  open,
  close,
}: {
  shows: Show[];
  open: (e: Show) => void;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [answers, setAnswers] = useState<Partial<Record<Field, string>>>({});
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  let candidates = shows;
  let ready = true;
  const groups = [];
  for (const [i, field] of fields.entries()) {
    const values = [...new Set(candidates.map((e) => value(e, field)))];
    const selected = values.length === 1 ? values[0] : answers[field];
    if (values.some(Boolean))
      groups.push(
        <fieldset key={field}>
          <legend>{field}</legend>
          {values.length === 1 ? (
            <span>{selected}</span>
          ) : (
            <div className="show-times">
              {values.map((v) => (
                <button
                  key={v}
                  aria-pressed={v === selected}
                  onClick={() =>
                    setAnswers({
                      ...Object.fromEntries(
                        fields.slice(0, i).map((k) => [k, answers[k]]),
                      ),
                      [field]: v,
                    })
                  }
                >
                  {v}
                </button>
              ))}
            </div>
          )}
        </fieldset>,
      );
    if (selected === undefined) {
      ready = false;
      break;
    }
    candidates = candidates.filter((e) => value(e, field) === selected);
  }
  return (
    <dialog
      ref={ref}
      className="version-choice"
      aria-labelledby="version-title"
      onCancel={close}
    >
      <button className="like" aria-label="Close" onClick={close}>
        <X size={18} />
      </button>
      <small>Choose a screening</small>
      <h2 id="version-title">{shows[0].name}</h2>
      {groups}
      <button
        className="primary w-full"
        disabled={!ready}
        onClick={() => open(candidates[0])}
      >
        Choose seats{ready ? " · " + money(candidates[0].price) + " + GST" : ""}
      </button>
    </dialog>
  );
}
