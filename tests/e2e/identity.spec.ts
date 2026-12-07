import { expect, test, type Locator, type Page } from "@playwright/test";

/** A value in the profile's details list. The nationality row starts with a flag, and the
 *  hometown also appears in the "You grew up in..." sentence, so match the row itself. */
const row = (profile: Locator, text: string | RegExp) => profile.locator("dd").filter({ hasText: text });
const nationality = (profile: Locator) => profile.locator("dt", { hasText: /^Nationality$/ }).locator("xpath=following-sibling::dd");

// Nationality, cultural background and hometown: chosen in onboarding, shown on the profile,
// persisted across reloads, and editable later. Runs on the desktop and mobile projects.

interface Choices {
  nationality?: { search: string; option: RegExp };
  cultures?: string[];
  selfDescribe?: string;
  hometown?: { search: string; option: RegExp } | { custom: string; countrySearch: string; country: RegExp };
}

async function signUp(page: Page) {
  // A different address per simulated player, so the per-IP sign-up limit applies as it would in real use.
  await page.setExtraHTTPHeaders({ "x-forwarded-for": `10.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250) + 1}` });
  await page.goto("/signup");
  await page.getByLabel("Email").fill(`id-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.test`);
  await page.getByLabel("Password").fill("correct-horse-battery");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/play\/new/);
}

async function pick(page: Page, combobox: string, search: string, option: RegExp) {
  await page.getByRole("combobox", { name: combobox }).fill(search);
  await page.getByRole("option", { name: option }).first().click();
}

async function createCharacter(page: Page, c: Choices) {
  await page.getByLabel("First name").fill("Asha");
  await page.getByLabel("Last name").fill("Rao");

  // Where you're from is folded away on the first step, and all of it is optional.
  if (c.nationality || c.cultures?.length || c.hometown) await page.getByRole("button", { name: /Where you're from/ }).click();
  if (c.nationality) await pick(page, "Nationality", c.nationality.search, c.nationality.option);
  if (c.cultures?.length) {
    await page.getByRole("button", { name: /Cultural background/ }).click();
    for (const label of c.cultures) await page.getByRole("button", { name: label, exact: true }).click();
    if (c.selfDescribe) await page.getByLabel("In your own words").fill(c.selfDescribe);
  }
  if (c.hometown && "search" in c.hometown) await pick(page, "Hometown", c.hometown.search, c.hometown.option);
  if (c.hometown && "custom" in c.hometown) {
    await page.getByRole("combobox", { name: "Hometown" }).fill(c.hometown.custom);
    await page.getByRole("button", { name: `Add “${c.hometown.custom}” as my hometown` }).click();
    await pick(page, "Country it's in", c.hometown.countrySearch, c.hometown.country);
  }
  await page.getByRole("button", { name: "Customise" }).click();
  await page.getByRole("radio", { name: /Technology/ }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Start my life" }).click();
  await expect(page).toHaveURL(/\/play\/[0-9a-f-]{36}$/);
  return new URL(page.url()).pathname;
}

/** My Life, with its folded profile opened. */
async function openProfile(page: Page, base: string): Promise<Locator> {
  await page.goto(`${base}?sheet=life`);
  const life = page.getByRole("region", { name: "My Life" });
  await life.getByText("Profile and where you're from").click();
  return life;
}

test("Indian, South Asian, from Mumbai: chosen, shown, persisted and editable", async ({ page }) => {
  await signUp(page);
  const base = await createCharacter(page, {
    nationality: { search: "Ind", option: /\bIndia\b/ },
    cultures: ["South Asian"],
    hometown: { search: "Mumb", option: /Mumbai, India/ },
  });

  const profile = await openProfile(page, base);
  await expect(nationality(profile)).toHaveText(/India$/);
  await expect(row(profile, "Mumbai, India")).toBeVisible();
  await expect(profile.getByText("South Asian")).toBeVisible();
  // The opening of My Story mentions where they grew up, and Larkhaven.
  await expect(page.getByText(/You grew up in Mumbai, India, and now you've moved to Larkhaven/)).toBeVisible();

  await page.reload();
  await profile.getByText("Profile and where you're from").click();
  await expect(row(profile, "Mumbai, India")).toBeVisible();

  // Edit: move the hometown to Pune.
  await page.getByRole("button", { name: /Edit where you're from/ }).click();
  const dialog = page.getByRole("dialog", { name: "Where you're from" });
  await dialog.getByRole("button", { name: "Clear hometown" }).click();
  await dialog.getByRole("combobox", { name: "Hometown" }).fill("Pune");
  await dialog.getByRole("option", { name: /Pune, India/ }).click();
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toBeHidden();
  await page.reload();
  await profile.getByText("Profile and where you're from").click();
  await expect(row(profile, "Pune, India")).toBeVisible();
});

test("an American who grew up in London, with a mixed background", async ({ page }) => {
  await signUp(page);
  const base = await createCharacter(page, {
    nationality: { search: "United St", option: /United States$|United States\b(?! Minor)/ },
    cultures: ["Mixed / Multiracial", "Black / African descent", "White / European descent"],
    hometown: { search: "Lond", option: /London, United Kingdom/ },
  });
  const profile = await openProfile(page, base);
  await expect(nationality(profile)).toHaveText(/United States$/);
  await expect(row(profile, "London, United Kingdom")).toBeVisible();
  await expect(profile.getByText("Mixed / Multiracial, Black / African descent, White / European descent")).toBeVisible();
});

test("a custom hometown and a self-described background", async ({ page }) => {
  await signUp(page);
  const base = await createCharacter(page, {
    cultures: ["Prefer to self-describe"],
    selfDescribe: "Tamil and Malaysian",
    hometown: { custom: "Tiruchirappalli", countrySearch: "Ind", country: /\bIndia\b/ },
  });
  const profile = await openProfile(page, base);
  await expect(row(profile, "Tiruchirappalli, India")).toBeVisible();
  await expect(profile.getByText("Tamil and Malaysian")).toBeVisible();
  await expect(profile.getByText("Nationality")).toHaveCount(0);
});

test("skipping every optional field", async ({ page }) => {
  await signUp(page);
  const base = await createCharacter(page, {});
  const profile = await openProfile(page, base);
  await expect(profile.getByText("Nationality")).toHaveCount(0);
  await expect(profile.getByText("Grew up in")).toHaveCount(0);
  await expect(profile.getByText("Cultural background")).toHaveCount(0);
  await expect(page.getByText(/You grew up in/)).toHaveCount(0);
});
