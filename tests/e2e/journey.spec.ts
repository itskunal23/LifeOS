import { expect, test, type Page } from "@playwright/test";

// The core journey against a real local Supabase: sign up → create a life → act → meet
// someone → advance time → academic milestone → apply for a job → read the story.

async function resolveDecisions(page: Page) {
  for (let i = 0; i < 6; i++) {
    const section = page.getByRole("heading", { name: "Waiting on you" });
    if (!(await section.isVisible().catch(() => false))) return;
    const card = page.locator("article").first();
    const id = await card.getAttribute("aria-labelledby");
    const choice = card.locator("button:visible:not([disabled])").first();
    await choice.click();
    const confirm = page.getByRole("button", { name: "Commit to this" });
    if (await confirm.isVisible({ timeout: 1500 }).catch(() => false)) await confirm.click();
    await expect(page.locator('[role="status"]:not([data-indicator-status])')).toBeVisible();
    await page.getByRole("button", { name: "OK", exact: true }).click();
    // The result can show a moment before the refreshed page drops the answered card.
    if (id) await expect(page.locator(`article[aria-labelledby="${id}"]`)).toHaveCount(0);
  }
}

test("a new player can live their first term", async ({ page, isMobile }) => {
  const email = `e2e-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.test`;

  // A different address per simulated player, so the per-IP sign-up limit applies as it would in real use.
  await page.setExtraHTTPHeaders({ "x-forwarded-for": `10.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250) + 1}` });
  await page.goto("/signup");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("correct-horse-battery");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/play\/new/);

  // Onboarding
  await page.getByLabel("First name").fill("Wren");
  await page.getByLabel("Last name").fill("Calloway");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByText("First in the family").click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByText("Public university").click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Technology" }).click();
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

  // Persisted header shows the real character
  await expect(page.getByText("Wren Calloway").filter({ visible: true }).first()).toBeVisible();

  // First decision (orientation evening) needs confirmation
  await resolveDecisions(page);

  // Meet the roommate, who is here at Wexler Hall
  const theo = page.getByRole("listitem").filter({ hasText: /Theo|Someone you haven't met/ }).first();
  if (await theo.isVisible().catch(() => false)) {
    await theo.getByRole("button", { name: /Say hello|Spend time/ }).click();
    await theo.getByRole("button").filter({ hasText: /Introduce|Chat/ }).first().click();
    await expect(page.locator('[role="status"]:not([data-indicator-status])')).toBeVisible();
    await page.getByRole("button", { name: "OK", exact: true }).click();
  }

  // Advance a day with the dock's Next day button; the feed starts a new day
  await page.getByRole("button", { name: /Next day/ }).click();
  await expect(page.locator('[role="status"]:not([data-indicator-status])')).toContainText(/day/i);
  await page.getByRole("button", { name: "OK", exact: true }).click();
  await resolveDecisions(page);

  // Skip ahead lives in its own sheet
  await page.getByRole("link", { name: /Skip ahead a week/ }).click();
  const skipSheet = page.getByRole("dialog", { name: "Skip ahead" });
  await skipSheet.getByRole("button", { name: "Live the next week" }).click();
  await expect(skipSheet.locator('[role="status"]:not([data-indicator-status])')).toContainText(/days? passed/);
  await skipSheet.getByRole("button", { name: "OK", exact: true }).click();
  await page.goto(base);

  // Academic milestone: skip to the end of term (resolving anything that blocks)
  for (let i = 0; i < 12; i++) {
    await resolveDecisions(page);
    await page.goto(`${base}?sheet=time`);
    const skip = page.getByRole("dialog", { name: "Skip ahead" }).getByRole("button", { name: "Skip to the next milestone" });
    if (await skip.isDisabled()) {
      await page.goto(base);
      continue;
    }
    await skip.click();
    await page.getByRole("button", { name: "Commit to this" }).click();
    await expect(page.locator('[role="status"]:not([data-indicator-status])')).toBeVisible();
    await page.getByRole("button", { name: "OK", exact: true }).click();
    await page.goto(`${base}?sheet=work`);
    await expect(page.getByRole("dialog", { name: "School & work" })).toBeVisible();
    if (await page.getByText(/Transcript \(\d+ courses\)/).isVisible().catch(() => false)) break;
    await page.goto(base);
  }
  const work = page.getByRole("dialog", { name: "School & work" });
  await expect(work.getByText(/Transcript \(\d+ courses\)/)).toBeVisible();

  // Apply for an opportunity (the café job is open to anyone)
  const cafe = work.getByRole("listitem").filter({ hasText: "Grindstone" }).first();
  await cafe.getByRole("button", { name: "Apply" }).click();
  await expect(work.locator('[role="status"]:not([data-indicator-status])')).toBeVisible();

  // Story timeline reflects real events
  await page.goto(`${base}?sheet=life`);
  const life = page.getByRole("dialog", { name: "My life" });
  await expect(life.getByRole("heading", { name: "My Story" })).toBeVisible();
  await expect(life.locator("ol li").first()).toBeVisible();

  // Persistence: a reload shows the same advanced day in the feed
  await page.goto(base);
  const today = page.getByRole("heading", { level: 2 }).filter({ hasText: "Today" });
  const date = (await today.textContent())?.replace("Today", "").trim();
  await page.reload();
  if (!isMobile && date) await expect(page.getByRole("heading", { level: 2 }).filter({ hasText: date })).toBeVisible();
});
