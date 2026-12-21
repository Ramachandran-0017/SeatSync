import { readFile } from "node:fs/promises";
import { test, expect, type Page } from "@playwright/test";

async function selectVersion(page: Page) {
  const dialog = page.getByRole("dialog");
  for (const name of ["Chennai", "Tamil", "3D"])
    await dialog.getByRole("button", { name, exact: true }).click();
  await dialog.getByRole("button", { name: /Choose seats/ }).click();
}

test("unique across discovery, saved, city and search", async ({ page }) => {
  await page.goto("./");
  const titles = page.locator(".cards h3");
  async function unique(n: number) {
    await expect(titles).toHaveCount(n);
    expect(new Set(await titles.allTextContents()).size).toBe(n);
  }
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  await unique(33);
  const original = await titles.allTextContents();
  const banner = page.locator(".feature h1");
  const first = await banner.innerText();
  expect(original).toContain(first);
  await click("Next event");
  await expect(banner).not.toHaveText(first);
  expect(original).toContain(await banner.innerText());
  await expect(titles).toHaveText(original);
  await unique(33);
  await click("Save Avengers: Doomsday");
  await click("Saved");
  await unique(1);
  await click("Movies");
  await unique(27);
  await page.getByLabel("Search events").fill("Avengers");
  await unique(1);
  await page.getByLabel("City", { exact: true }).selectOption("Bengaluru");
  await page.locator(".card h3").click();
  await click("Tamil");
  await expect(
    page.getByRole("button", { name: "2D", exact: true }),
  ).toHaveCount(0);
  await expect(page.getByRole("dialog")).toContainText("3D");
  await click("Close");
  await page.getByLabel("City", { exact: true }).selectOption("Chennai");
  await page.getByLabel("Search events").fill("Train");
  await page.locator(".card h3").click();
  await expect(page.getByRole("group", { name: "Showtimes" })).toBeVisible();
});
for (const width of [1440, 390]) {
  test("guest checkout and tab sync at " + width, async ({ page, context }) => {
    await page.setViewportSize({ width, height: 900 });
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("response", (r) => {
      if (r.status() >= 400) errors.push(r.url());
    });
    page.on("websocket", (ws) => errors.push(ws.url()));
    await page.goto("./");
    const btn = (name: string) =>
      page.getByRole("button", { name, exact: true });
    await expect(page.getByText(/Guest demo ·/)).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Explore events" }),
    ).toBeVisible();
    await expect(page.locator(".logo img")).toHaveJSProperty("complete", true);
    await btn("Movies").click();
    await expect(page.locator(".cards article")).toHaveCount(27);
    await expect
      .poll(
        () =>
          page
            .locator(".cards .film-cover")
            .evaluateAll(
              (images) =>
                images.filter((x) => (x as HTMLImageElement).naturalWidth > 0)
                  .length,
            ),
        { timeout: 15000 },
      )
      .toBe(27);
    const language = page.getByLabel("Movie language");
    await language.selectOption({ label: "Tamil" });
    await expect(
      page
        .locator(".cards")
        .getByRole("heading", { name: "Train", exact: true }),
    ).toHaveCount(1);
    await language.selectOption({ label: "English" });
    await expect(
      page
        .locator(".cards")
        .getByRole("heading", { name: "Dune: Part Three", exact: true }),
    ).toHaveCount(1);
    await language.selectOption({ label: "All languages" });
    await expect(
      page.getByRole("heading", { name: "Now showing" }),
    ).toBeVisible();
    if (process.env.SHOTS)
      await page.screenshot({ path: "../.local/films-" + width + ".png" });
    await btn("Book tickets").click();
    await selectVersion(page);
    await expect(page.getByText("Screen", { exact: true })).toBeVisible();
    await expect(
      page.getByRole("group", { name: "Showtimes" }).getByRole("button"),
    ).toHaveCount(3);
    await page.getByRole("button", { name: /4:00\s*pm/i }).click();
    await btn("B5").click();
    await expect(btn("Pay ₹234.82")).toBeEnabled();
    await btn("B6").click();
    await expect(page.locator(".fare-lines > div")).toHaveText([
      "2 × ₹199₹398",
      "CGST (9%)₹35.82",
      "SGST (9%)₹35.82",
    ]);
    await expect(btn("Pay ₹469.64")).toBeEnabled();
    if (process.env.SHOTS)
      await page.screenshot({
        path: "../.local/checkout-" + width + ".png",
        fullPage: true,
      });
    const other = await context.newPage();
    await other.goto("./");
    await other
      .getByRole("button", { name: "Book tickets", exact: true })
      .click();
    await selectVersion(other);
    const held = other.getByRole("button", { name: "B5", exact: true });
    await btn("Pay ₹469.64").click();
    await expect(
      page.getByRole("dialog", { name: "Processing payment" }),
    ).toContainText("₹469.64");
    const ticket = page.getByRole("article", { name: "Digital ticket" });
    await expect(ticket).toBeVisible();
    await expect(ticket).toContainText("Avengers: Doomsday");
    await expect(ticket).toContainText("Tamil · 3D");
    await expect(ticket).toContainText("₹469.64");
    await expect(ticket).toContainText(/4:00\s*pm/i);
    await expect(held).toBeEnabled();
    await other.getByRole("button", { name: /4:00\s*pm/i }).click();
    await expect(held).toHaveClass(/sold/);
    const [file] = await Promise.all([
      page.waitForEvent("download"),
      btn("Save ticket").click(),
    ]);
    expect(await file.failure()).toBeNull();
    await expect(ticket).toContainText("B5");
    await expect(ticket).toContainText("B6");
    await expect(ticket).toContainText(/SS-[A-F0-9]{10}/);
    await expect(page.getByText(/QR code/i)).toHaveCount(0);
    expect(file.suggestedFilename()).toMatch(/^SS-[A-F0-9]{10}\.png$/);
    const png = await readFile(await file.path());
    expect(png.toString("ascii", 1, 4)).toBe("PNG");
    expect(png.length).toBeGreaterThan(20000);
    if (process.env.SHOTS)
      await file.saveAs("../.local/pass-" + width + ".png");
    const [calendar] = await Promise.all([
      page.waitForEvent("download"),
      btn("Add to calendar").click(),
    ]);
    const event = await readFile(await calendar.path(), "utf8");
    expect(event).toContain("BEGIN:VEVENT");
    expect(event).toContain("DTSTART:");
    expect(event).toContain("B5");
    expect(event).toContain("B6");
    await page.reload();
    await btn("My tickets").click();
    await page.getByText("confirmed", { exact: true }).click();
    await expect(ticket).toBeVisible();
    page.once("dialog", (d) => d.accept());
    await btn("Cancel booking").click();
    await expect(page.getByText("Ticket cancelled")).toBeVisible();
    await expect(held).toBeEnabled();
    expect(errors).toEqual([]);
  });
}
