import { test, expect } from "@playwright/test";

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
    await btn("Book tickets").click();
    await btn("B5").click();
    await btn("B6").click();
    await btn("Reserve seats").click();
    await expect(page.getByText(/Seats held for/)).toBeVisible();
    const other = await context.newPage();
    await other.goto("./");
    await other
      .getByRole("button", { name: "Book tickets", exact: true })
      .click();
    const held = other.getByRole("button", { name: "B5", exact: true });
    await expect(held).toHaveClass(/held/);
    await btn("Confirm demo payment").click();
    const qr = page.getByAltText("Admission QR code");
    await expect(qr).toBeVisible();
    await expect(held).toHaveClass(/sold/);
    const [file] = await Promise.all([
      page.waitForEvent("download"),
      page.getByText("Download QR ticket").click(),
    ]);
    expect(await file.failure()).toBeNull();
    await page.reload();
    await btn("My tickets").click();
    await page.getByText("confirmed", { exact: true }).click();
    await expect(qr).toBeVisible();
    page.once("dialog", (d) => d.accept());
    await btn("Cancel and refund").click();
    await expect(page.getByText("Ticket refunded")).toBeVisible();
    await expect(held).toBeEnabled();
    expect(errors).toEqual([]);
  });
}
