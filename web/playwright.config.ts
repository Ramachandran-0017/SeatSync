import { defineConfig } from "@playwright/test";
import { randomUUID } from "node:crypto";
const port = 8106;
const baseURL = "http://127.0.0.1:" + port;
const py =
  process.platform === "win32" ? ".venv\\Scripts\\python.exe" : "python";
export default defineConfig({
  testDir: "e2e",
  workers: 1,
  timeout: 30000,
  use: { baseURL, channel: process.env.CHROME ? "chrome" : undefined },
  webServer: {
    cwd: "..",
    command:
      py +
      " -m alembic upgrade head && " +
      py +
      " -m uvicorn app.main:app --port " +
      port,
    url: baseURL + "/api/health",
    env: {
      DATABASE_URL: "sqlite+aiosqlite:///./test-" + randomUUID() + ".db",
      REDIS_URL: "",
      JWT_SECRET: randomUUID(),
      RAZORPAY_KEY_ID: "",
      RAZORPAY_KEY_SECRET: "",
      SEED_DEMO: "true",
    },
  },
});
