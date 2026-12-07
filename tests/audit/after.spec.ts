// Temporary audit of the redesigned journey.
import { expect, test, type Page } from "@playwright/test";
import fs from "node:fs";

const OUT = process.env.AUDIT_OUT!;
const ONLY = process.env.AUDIT_SIZES?.split(",");
const SIZES = [
  { name: "se", width: 375, height: 667 },
  { name: "iphone", width: 390, height: 844 },
  { name: "iphone-pro", width: 393, height: 852 },
  { name: "desktop", width: 1440, height: 900 },
].filter((s) => !ONLY || ONLY.includes(s.name));
const DARK = process.env.AUDIT_DARK === "1";
const FULL = process.env.AUDIT_FULL === "1";
const report: string[] = [];

async function measure(page: Page, size: string, screen: string) {
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(500);
  const m = await page.evaluate(() => ({ h: document.documentElement.scrollHeight, vh: window.innerHeight, w: document.documentElement.scrollWidth, vw: window.innerWidth }));
  report.push(`${size}\t${screen}\tpage ${m.h}px / viewport ${m.vh}px\t${m.h > m.vh + 2 ? "SCROLLS" : "fits"}\toverflowX ${m.w > m.vw}`);
  await page.screenshot({ path: `${OUT}/${size}${DARK ? "-dark" : ""}-${screen}.png`, fullPage: FULL });
}

for (const s of SIZES) {
  test(`after ${s.name}`, async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: s.width, height: s.height }, isMobile: s.name !== "desktop", hasTouch: s.name !== "desktop", colorScheme: DARK ? "dark" : "light" });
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
    await page.getByLabel("First name").fill("Wren");
    await page.getByLabel("Last name").fill("Calloway");
    await measure(page, s.name, "03-who");
    await page.getByRole("button", { name: /Where you're from/ }).click();
    await measure(page, s.name, "03b-who-origin");
    await page.getByRole("button", { name: "Continue" }).click();
    await page.getByRole("radio", { name: /Technology/ }).click();
    await measure(page, s.name, "04-interests");
    await page.getByRole("button", { name: "Continue" }).click();
    await measure(page, s.name, "05-begins");
    await page.getByRole("button", { name: "Start my life" }).click();
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${OUT}/${s.name}${DARK ? "-dark" : ""}-06-transition.png` });
    await expect(page).toHaveURL(/\/play\/[0-9a-f-]{36}$/);
    await measure(page, s.name, "07-today");
    const base = new URL(page.url()).pathname;
    for (const [sheet, name] of [["places", "08-explore"], ["people", "09-people"], ["work", "10-career"], ["life", "11-mylife"], ["time", "12-skip"]] as const) {
      await page.goto(`${base}?sheet=${sheet}`);
      await measure(page, s.name, name);
    }
    fs.appendFileSync(`${OUT}/report.tsv`, report.splice(0).join("\n") + "\n");
    await ctx.close();
  });
}
