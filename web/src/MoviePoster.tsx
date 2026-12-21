import { films } from "./movies";
const posters = import.meta.glob<string>("./art/*", {
  eager: true,
  import: "default",
  query: "?url",
});
export function MoviePoster({ title }: { title: string }) {
  const film = films.find((f) => f.name === title);
  if (!film) return <div className="missing-film">{title}</div>;
  const src = posters["./art/" + film.poster];
  return (
    <div className="film-art">
      <img className="film-blur" src={src} alt="" aria-hidden="true" />
      <img className="film-cover" src={src} alt={title + " poster"} />
    </div>
  );
}
