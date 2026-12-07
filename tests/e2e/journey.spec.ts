import { expect, test, type Page } from "@playwright/test";

// The core journey against a real local Supabase: sign up → create a life → act → meet
// someone → advance time → academic milestone → apply for a job → read the story.

async function resolveDecisions(page: Page) {
  for (let i = 0; i < 6; i++) {
    const section = page.getByRole("heading", { name: "Waiting on you" });
    if (!(await section.isVisible().catch(() => false))) return;
    const card = page.locator("article").first();
    const choice = card.locator("button:visible:not([disabled])").first();
    await choice.click();
    const confirm = page.getByRole("button", { name: "Commit to this" });
    if (await confirm.isVisible({ timeout: 1500 }).catch(() => false)) await confirm.click();
    await expect(page.locator('[role="status"]:not([data-indicator-status])')).toBeVisible();
    await page.getByRole("button", { name: "Dismiss" }).click();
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
    await page.getByRole("button", { name: "Dismiss" }).click();
  }

  // Do an activity, then advance time
  await page.getByRole("button", { name: /End the day|Go to sleep/ }).first().click();
  await expect(page.locator('[role="status"]:not([data-indicator-status])')).toContainText(/day/i);
  await page.getByRole("button", { name: "Dismiss" }).click();
  await resolveDecisions(page);
  await page.getByRole("button", { name: "Live the next week" }).click();
  await expect(page.locator('[role="status"]:not([data-indicator-status])')).toContainText(/days? passed/);
  await page.getByRole("button", { name: "Dismiss" }).click();

  // Academic milestone: skip to the end of term (resolving anything that blocks)
  for (let i = 0; i < 12; i++) {
    await resolveDecisions(page);
    const skip = page.getByRole("button", { name: "Skip to the next milestone" });
    if (await skip.isDisabled()) continue;
    await skip.click();
    await page.getByRole("button", { name: "Commit to this" }).click();
    await expect(page.locator('[role="status"]:not([data-indicator-status])')).toBeVisible();
    await page.getByRole("button", { name: "Dismiss" }).click();
    await page.goto(page.url().replace(/\/play\/([^/]+).*/, "/play/$1/career"));
    if (await page.getByText("Transcript").isVisible().catch(() => false)) break;
    await page.goto(page.url().replace(/\/career.*/, ""));
  }
  await expect(page.getByText(/Transcript \(\d+ courses\)/)).toBeVisible();

  // Apply for an opportunity (the café job is open to anyone)
  const cafe = page.getByRole("listitem").filter({ hasText: "Grindstone" }).first();
  await cafe.getByRole("button", { name: "Apply" }).click();
  await expect(page.locator('[role="status"]:not([data-indicator-status])')).toBeVisible();

  // Story timeline reflects real events
  await page.goto(page.url().replace(/\/career.*/, "/life"));
  await expect(page.getByRole("heading", { name: "My Story" })).toBeVisible();
  await expect(page.locator("ol li").first()).toBeVisible();

  // Persistence: a reload shows the same advanced date
  const date = await page.locator("aside, header").getByText(/(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]* \d{1,2}/).first().textContent();
  await page.reload();
  if (!isMobile && date) await expect(page.getByText(date.trim()).first()).toBeVisible();
});
