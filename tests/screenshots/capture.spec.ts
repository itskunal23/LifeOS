// Captures README screenshots from a real playthrough (real persisted data, nothing staged).
// Run: pnpm screenshots   (needs `supabase start` and .env.local; see docs/DEVELOPMENT.md)
import { expect, test, type Page } from "@playwright/test";

const OUT = "docs/screenshots";
const DESKTOP = { width: 1440, height: 960 };

async function dismiss(page: Page) {
  const btn = page.getByRole("button", { name: "Dismiss" });
  if (await btn.isVisible({ timeout: 8000 }).catch(() => false)) await btn.click();
}

async function resolveDecisions(page: Page) {
  for (let i = 0; i < 8; i++) {
    if (!(await page.getByRole("heading", { name: "Waiting on you" }).isVisible().catch(() => false))) return;
    await page.locator("article").first().locator("button:not([disabled])").first().click();
    const confirm = page.getByRole("button", { name: "Commit to this" });
    if (await confirm.isVisible({ timeout: 1500 }).catch(() => false)) await confirm.click();
    await expect(page.locator('[role="status"]:not([data-indicator-status])')).toBeVisible({ timeout: 20_000 });
    await dismiss(page);
  }
}

async function interactWithSomeoneHere(page: Page) {
  const person = page.locator("li").filter({ has: page.getByRole("button", { name: /Say hello|Spend time/ }) }).first();
  if (!(await person.isVisible().catch(() => false))) return;
  await person.getByRole("button", { name: /Say hello|Spend time/ }).click();
  const option = person.locator("button:not([disabled])").filter({ hasText: /Introduce|Chat|Coffee/ }).first();
  if (await option.isVisible().catch(() => false)) {
    await option.click();
    await expect(page.locator('[role="status"]:not([data-indicator-status])')).toBeVisible({ timeout: 20_000 });
    await dismiss(page);
  }
}

async function shot(page: Page, name: string) {
  await page.waitForLoadState("networkidle");
  await page.screenshot({ path: `${OUT}/${name}.png` });
}

test("capture README screenshots", async ({ page, browser }) => {
  test.setTimeout(600_000);
  await page.setViewportSize(DESKTOP);

  await page.goto("/");
  await shot(page, "landing");

  await page.goto("/signup");
  await page.getByLabel("Email").fill(`shots-${Date.now()}@example.test`);
  await page.getByLabel("Password").fill("correct-horse-battery");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/play\/new/);

  await page.getByLabel("First name").fill("Wren");
  await page.getByLabel("Last name").fill("Calloway");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByText("First in the family").click();
  await shot(page, "onboarding");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByText("Public university").click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Technology" }).click();
  await page.getByRole("button", { name: "Startups" }).click();
  await page.locator("select").selectOption("cs");
  await page.getByRole("button", { name: "Continue" }).click();
  // How you grew up: answer all four moments.
  for (const answer of ["Tell his mum exactly what happened", "Say it's yours", "Take the chip shop shifts", "Say no, and promise to visit every month"]) {
    await page.getByRole("button", { name: answer }).click();
  }
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Move in" }).click();
  await expect(page).toHaveURL(/\/play\/[0-9a-f-]{36}$/);
  const base = new URL(page.url()).pathname;

  // A first decision, exactly as a new player sees it.
  await shot(page, "today-first-evening");

  // Live a bit: decide, meet people, sleep, then let terms play out into year two.
  await resolveDecisions(page);
  await interactWithSomeoneHere(page);
  await page.getByRole("button", { name: /End the day|Go to sleep/ }).first().click();
  await dismiss(page);
  let sawSummer = false;
  for (let i = 0; i < 14; i++) {
    await page.goto(base);
    await resolveDecisions(page);
    const day = await page.locator("aside").first().innerText();
    // Stop once the second fall term has begun: grades, a transcript and a year recap exist.
    if (/Summer/.test(day)) sawSummer = true;
    if (sawSummer && /Fall term/.test(day)) break;
    const skip = page.getByRole("button", { name: "Skip to the next milestone" });
    if (await skip.isDisabled()) continue;
    await skip.click();
    await page.getByRole("button", { name: "Commit to this" }).click();
    await expect(page.locator('[role="status"]:not([data-indicator-status])')).toBeVisible({ timeout: 60_000 });
    await dismiss(page);
  }
  await page.goto(base);
  await resolveDecisions(page);
  await interactWithSomeoneHere(page);

  // Show the result panel on Today after a real action.
  await page.goto(base);
  const firstAction = page.getByRole("heading", { name: "What you could do" }).locator("xpath=../..").locator("button:not([disabled])").first();
  if (await firstAction.isVisible().catch(() => false)) {
    await firstAction.click();
    await expect(page.locator('[role="status"]:not([data-indicator-status])')).toBeVisible({ timeout: 20_000 });
  }
  await shot(page, "today");
  await dismiss(page);

  await page.goto(`${base}/explore?at=penhallow_library`);
  await shot(page, "explore");
  await page.goto(`${base}/career`);
  await shot(page, "career");
  await page.goto(`${base}/connect`);
  const firstPerson = page.getByRole("navigation", { name: "People" }).getByRole("link").nth(1);
  if (await firstPerson.isVisible().catch(() => false)) await firstPerson.click();
  await shot(page, "connect");
  await page.goto(`${base}/connect`);
  await shot(page, "feed");
  await page.goto(`${base}/life`);
  await shot(page, "my-life");

  // Mobile and dark mode share the same session.
  const state = await page.context().storageState();
  const mobile = await browser.newContext({ storageState: state, viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, baseURL: "http://localhost:3000" });
  const m = await mobile.newPage();
  await m.goto(base);
  await shot(m, "mobile-today");
  await m.goto(`${base}/life`);
  await shot(m, "mobile-my-life");
  await mobile.close();

  const dark = await browser.newContext({ storageState: state, viewport: DESKTOP, colorScheme: "dark", baseURL: "http://localhost:3000" });
  const d = await dark.newPage();
  await d.goto(base);
  await shot(d, "dark-today");
  await d.goto(`${base}/career`);
  await shot(d, "dark-career");
  await dark.close();
});
