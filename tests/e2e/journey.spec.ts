import { expect, test, type Page } from "@playwright/test";

// The new-player journey against a real local Supabase: landing → sign up → a three-step
// character → the first decision → time → every tab → a term later → persistence.

const result = (page: Page) => page.locator('[role="status"]:not([data-indicator-status])').filter({ has: page.getByRole("button", { name: "OK", exact: true }) });

async function dismiss(page: Page) {
  await expect(result(page)).toBeVisible();
  await result(page).getByRole("button", { name: "OK", exact: true }).click();
}

/** Answers whatever decision Today is showing, until none are left. */
async function resolveDecisions(page: Page) {
  for (let i = 0; i < 8; i++) {
    const card = page.locator("article[aria-labelledby^='ev-']").first();
    if (!(await card.isVisible().catch(() => false))) return;
    const id = await card.getAttribute("aria-labelledby");
    await card.locator("button:visible:not([disabled])").filter({ hasNotText: /^(More|Less)$/ }).first().click();
    const confirm = page.getByRole("button", { name: "Commit to this" });
    if (await confirm.isVisible({ timeout: 1500 }).catch(() => false)) await confirm.click();
    await dismiss(page);
    // The result can show a moment before the refreshed page drops the answered card.
    if (id) await expect(page.locator(`article[aria-labelledby="${id}"]`)).toHaveCount(0);
  }
}

const tab = (page: Page, name: string) => page.getByRole("navigation", { name: "Game" }).getByRole("link", { name, exact: true });

test("a new player goes from the landing page to a lived first term", async ({ page }) => {
  // A different address per simulated player, so the per-IP sign-up limit applies as it would in real use.
  await page.setExtraHTTPHeaders({ "x-forwarded-for": `10.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250) + 1}` });

  // 1. The landing page says what this is and offers one way in.
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/Start at eighteen/);
  await expect(page.getByRole("button", { name: /Start your life/ })).toBeInViewport();

  // 2–3. Sign up.
  await page.goto("/signup");
  await page.getByLabel("Email").fill(`e2e-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.test`);
  await page.getByLabel("Password").fill("correct-horse-battery");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/play\/new/);

  // 4–6. Who are you: a name, plus an optional nationality and hometown.
  await page.getByLabel("First name").fill("Wren");
  await page.getByLabel("Last name").fill("Calloway");
  await page.getByRole("button", { name: /Where you're from/ }).click();
  await page.getByRole("combobox", { name: "Nationality" }).fill("Cana");
  await page.getByRole("option", { name: /Canada/ }).first().click();
  await page.getByRole("combobox", { name: "Hometown" }).fill("Toron");
  await page.getByRole("option", { name: /Toronto, Canada/ }).first().click();
  await page.getByRole("button", { name: "Customise" }).click();

  // 7. A career direction, not a major or courses.
  await page.getByRole("radio", { name: /Technology/ }).click();
  await page.getByRole("button", { name: "Continue" }).click();

  // 8–9. Personality is optional: skip it and start.
  await expect(page.getByRole("heading", { name: "Your life begins" })).toBeVisible();
  await page.getByRole("button", { name: "Start my life" }).click();
  await expect(page).toHaveURL(/\/play\/[0-9a-f-]{36}$/);
  const base = new URL(page.url()).pathname;

  // 10–11. Straight into the first decision, on Today, and make it.
  await expect(page.getByText(/Good (morning|afternoon|evening), Wren/)).toBeVisible();
  await expect(page.locator("article[aria-labelledby^='ev-']").first()).toBeVisible();
  await resolveDecisions(page);

  // 12. Advance time.
  await page.getByRole("button", { name: /Next day/ }).click();
  await expect(result(page)).toContainText(/day/i);
  await dismiss(page);
  await resolveDecisions(page);

  // 13. Today brings everything to you: what to do, and how the day has gone.
  await expect(page.getByRole("heading", { name: "Today so far" })).toBeVisible();

  // 14–17. Every tab, then back to Today, with the tab bar always there.
  await tab(page, "People").click();
  await expect(page.getByRole("heading", { level: 1, name: "People" })).toBeVisible();
  await tab(page, "Career").click();
  await expect(page.getByRole("heading", { level: 1, name: "Career" })).toBeVisible();
  await expect(page.getByText("Your direction")).toBeVisible();
  await expect(page.getByRole("button", { name: /Technology/ })).toBeVisible();
  await tab(page, "My Life").click();
  await expect(page.getByRole("heading", { level: 1, name: "My Life" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "My Story" })).toBeVisible();
  await tab(page, "Today").click();
  await expect(page.getByRole("button", { name: /Next day/ })).toBeVisible();

  // Skip ahead lives in its own sheet.
  await page.getByRole("link", { name: /Skip ahead/ }).click();
  const skipSheet = page.getByRole("dialog", { name: "Skip ahead" });
  await skipSheet.getByRole("button", { name: "Live the next week" }).click();
  await expect(skipSheet.locator('[role="status"]')).toBeVisible();
  await skipSheet.getByRole("button", { name: "OK", exact: true }).click();

  // A student job while term is on. The application result is a card (careers matter).
  await page.goto(`${base}?sheet=work`);
  await page.getByText(/more openings/).click().catch(() => {});
  const cafe = page.getByRole("listitem").filter({ hasText: "Grindstone" }).first();
  await cafe.getByRole("button", { name: "Apply" }).click();
  await expect(page.locator('[role="status"]').first()).toBeVisible();
  if (await result(page).isVisible().catch(() => false)) await dismiss(page);

  // Live out the term: skip to each milestone until the free first term ends with grades.
  const termEnd = page.getByText("To be continued");
  for (let i = 0; i < 16; i++) {
    await page.goto(base);
    if (await termEnd.isVisible().catch(() => false)) break;
    await resolveDecisions(page);
    await page.goto(`${base}?sheet=time`);
    const sheet = page.getByRole("dialog", { name: "Skip ahead" });
    const skip = sheet.getByRole("button", { name: "Skip to the next milestone" });
    if (!(await skip.isVisible().catch(() => false)) || (await skip.isDisabled())) continue;
    await skip.click();
    await page.getByRole("button", { name: "Commit to this" }).click();
    // The result stays readable even when this skip is the one that ends the free term.
    await expect(sheet.locator('[role="status"]')).toBeVisible();
    await sheet.getByRole("button", { name: "OK", exact: true }).click();
  }
  await expect(termEnd).toBeVisible();
  await expect(page.getByRole("link", { name: /Find out what happens next/ })).toBeVisible();
  await expect(page.getByRole("button", { name: "Share your term" })).toBeVisible();

  // The first term was really graded.
  await page.goto(`${base}?sheet=work`);
  await expect(page.getByText(/Transcript \(\d+ courses\)/)).toBeVisible();

  // 18. Persistence: a reload shows the same day.
  await page.goto(base);
  const dated = await page.locator("header p").filter({ hasText: /\d(am|pm)/ }).first().textContent();
  await page.reload();
  await expect(page.locator("header p").filter({ hasText: /\d(am|pm)/ }).first()).toHaveText(dated!);
});

test("a new player can start a life in two taps, without typing", async ({ page }) => {
  await page.setExtraHTTPHeaders({ "x-forwarded-for": `10.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250) + 1}` });
  await page.goto("/");
  await page.getByRole("button", { name: /Start your life/ }).click();
  await expect(page).toHaveURL(/\/play\/new/);
  // A name is already there, and another is one tap away.
  const first = page.getByLabel("First name");
  await expect(first).not.toHaveValue("");
  await expect(page.getByLabel("Last name")).not.toHaveValue("");
  await page.getByRole("button", { name: "Give me another name" }).click();
  await expect(first).not.toHaveValue("");
  await page.getByRole("button", { name: "Start my life" }).click();
  await expect(page).toHaveURL(/\/play\/[0-9a-f-]{36}$/);
  // Straight into the first decision, answered in one tap: no "are you sure?".
  const card = page.locator("article[aria-labelledby^='ev-']").first();
  await expect(card).toBeVisible();
  await card.locator("button:visible:not([disabled])").filter({ hasNotText: /^(More|Less)$/ }).first().click();
  await expect(page.getByRole("button", { name: "Commit to this" })).toHaveCount(0);
  await dismiss(page);
  await expect(page.getByRole("heading", { name: "What will you do?" })).toBeVisible();
});
