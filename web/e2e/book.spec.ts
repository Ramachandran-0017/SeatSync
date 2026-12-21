import { expect, test } from "@playwright/test";
for (const width of [1440, 390]) {
  test("book and cancel at " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: width > 500 ? 1000 : 844 });
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto("/");
    await expect(page.getByText("Explore events")).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    if (process.env.SHOTS)
      await page.screenshot({
        path: width > 500 ? "../docs/discover.png" : "../docs/mobile.png",
      });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    const button = (name: string) =>
      page.getByRole("button", { name, exact: true });
    await button("Movies").click();
    await expect(page.locator(".card")).toHaveCount(26);
    await button("Book tickets").click();
    await button("Chennai").click();
    await button("Tamil").click();
    await button("3D").click();
    await page.getByRole("button", { name: /Choose seats/ }).click();
    await button("B5").click();
    await button("B6").click();
    if (process.env.SHOTS && width > 500)
      await page.screenshot({ path: "../docs/seats.png" });
    await button("Pay ₹469.64").click();
    await button("New here? Create account").click();
    await page.getByLabel("Email").fill("fan" + width + "@example.com");
    await page.getByLabel("Password").fill("Test-only-12345");
    await button("Create account").click();
    await expect(
      page.getByRole("article", { name: "Digital ticket" }),
    ).toBeVisible();
    await expect(page.locator(".digital-ticket")).toContainText("₹469.64");
    await button("My tickets").click();
    await page.getByText("confirmed", { exact: true }).click();
    page.once("dialog", (d) => d.accept());
    await button("Cancel booking").click();
    await expect(page.getByText("Ticket cancelled")).toBeVisible();
    await button("All events").click();
    await button("Book tickets").click();
    await button("Chennai").click();
    await button("Tamil").click();
    await button("3D").click();
    await page.getByRole("button", { name: /Choose seats/ }).click();
    await expect(button("B5")).toBeEnabled();
    await button("All events").click();
    await button("Music").click();
    await button("Book tickets").click();
    await button("A1").click();
    await button("A2").click();
    await button("Pay ₹1,598").click();
    await expect(page.locator(".digital-ticket")).toContainText("Afterglow");
    await expect(page.locator(".digital-ticket")).toContainText("₹1,598");
    page.once("dialog", (d) => d.accept());
    await button("Cancel booking").click();
    await expect(page.getByText("Ticket cancelled")).toBeVisible();
    expect(errors).toEqual([]);
  });
}
