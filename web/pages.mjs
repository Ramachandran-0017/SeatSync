import { build } from "vite";
import { copyFile, readdir, mkdir } from "node:fs/promises";
import { join } from "node:path";

// The repository root is the Pages source. Keep the FastAPI build separate.
await build({
  mode: "pages",
  base: "./",
  build: { outDir: "dist-pages", assetsDir: "site", emptyOutDir: true },
});
const assets = "dist-pages/site";
await mkdir("../site", { recursive: true });
for (const name of await readdir(assets))
  await copyFile(join(assets, name), join("../site", name));
await copyFile("dist-pages/index.html", "../index.html");
await copyFile("dist-pages/ticket.svg", "../ticket.svg");
