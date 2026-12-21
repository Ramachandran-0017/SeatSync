import { defineConfig } from "@playwright/test";
const publicURL = process.env.SEATSYNC_PUBLIC_URL;
export default defineConfig({
  testDir: "pages-tests",
  workers: 1,
  use: {
    baseURL: publicURL || "http://127.0.0.1:8116/SeatSync/",
    channel: process.env.CHROME ? "chrome" : undefined,
  },
  webServer: publicURL
    ? undefined
    : {
        command:
          "npx --no-install vite preview --outDir dist-pages --base /SeatSync/ --host 127.0.0.1 --port 8116 --strictPort",
        url: "http://127.0.0.1:8116/SeatSync/",
      },
});
