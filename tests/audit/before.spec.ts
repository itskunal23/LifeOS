// Temporary audit: screenshots + page measurements of the current journey at phone and desktop sizes.
import { expect, test, type Page } from "@playwright/test";
import fs from "node:fs";

const OUT = process.env.AUDIT_OUT!;
const SIZES = [
  { name: "se", width: 375, height: 667 },
  { name: "iphone", width: 390, height: 844 },
  { name: "iphone-pro", width: 393, height: 852 },
  { name: "desktop", width: 1440, height: 900 },
];
const report: string[] = [];

async function measure(page: Page, size: string, screen: string) {
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(400);
  const m = await page.evaluate(() => ({
    h: document.documentElement.scrollHeight,
    vh: window.innerHeight,
    w: document.documentElement.scrollWidth,
    vw: window.innerWidth,
    buttons: [...document.querySelectorAll("button, a, input, select")].filter((e) => (e as HTMLElement).offsetParent !== null).length,
  }));
  report.push(`${size}\t${screen}\tpage ${m.h}px / viewport ${m.vh}px\t${m.h > m.vh + 2 ? "SCROLLS" : "fits"}\toverflowX ${m.w > m.vw}\tcontrols ${m.buttons}`);
  await page.screenshot({ path: `${OUT}/${size}-${screen}.png`, fullPage: true });
}

for (const s of SIZES) {
  test(`audit ${s.name}`, async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: s.width, height: s.height }, isMobile: s.name !== "desktop", hasTouch: s.name !== "desktop" });
    const page = await ctx.newPage();
    await page.setExtraHTTPHeaders({ "x-forwarded-for": `10.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250) + 1}` });
    await page.goto("/");
    await measure(page, s.name, "01-landing");
    await page.goto("/signup");
    await measure(page, s.name, "02-signup");
    await page.getByLabel("Email").fill(`audit-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.test`);
    await page.getByLabel("Password").fill("correct-horse-battery");
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page).toHaveURL(/\/play\/new/);
    await measure(page, s.name, "03-step1");
    await page.getByLabel("First name").fill("Wren");
    await page.getByLabel("Last name").fill("Calloway");
    await page.getByRole("button", { name: "Continue" }).click();
    await measure(page, s.name, "04-step2");
    await page.getByText("First in the family").click();
    await page.getByRole("button", { name: "Continue" }).click();
    await measure(page, s.name, "05-step3");
    await page.getByText("Public university").click();
    await page.getByRole("button", { name: "Continue" }).click();
    await measure(page, s.name, "06-step4");
    await page.getByRole("button", { name: "Technology" }).click();
    await page.getByRole("button", { name: "Continue" }).click();
    await measure(page, s.name, "07-step5");
    for (const a of ["Tell his mum exactly what happened", "Say it's yours", "Take the chip shop shifts", "Say no, and promise to visit every month"]) await page.getByRole("button", { name: a }).click();
    await page.getByRole("button", { name: "Continue" }).click();
    await measure(page, s.name, "08-step6");
    await page.getByRole("button", { name: "Move in" }).click();
    await expect(page).toHaveURL(/\/play\/[0-9a-f-]{36}$/);
    await measure(page, s.name, "09-first-screen");
    const later = page.getByRole("button", { name: "Decide later" });
    if (await later.isVisible({ timeout: 4000 }).catch(() => false)) await later.click();
    await measure(page, s.name, "10-today");
    const base = new URL(page.url()).pathname;
    for (const [sheet, name] of [["places", "11-explore"], ["work", "12-career"], ["people", "13-people"], ["life", "14-mylife"]] as const) {
      await page.goto(`${base}?sheet=${sheet}`);
      await measure(page, s.name, name);
    }
    fs.appendFileSync(`${OUT}/report.tsv`, report.splice(0).join("\n") + "\n");
    await ctx.close();
  });
}
