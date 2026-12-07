import { expect, test, type Locator, type Page } from "@playwright/test";

// The one-screen rule at real iPhone sizes, in light and dark: the landing page, each
// onboarding step and Today's essentials fit without scrolling, nothing overflows sideways,
// and the tab bar and time controls stay on screen with comfortable touch targets.

const PHONES = [
  { name: "iPhone SE", width: 375, height: 667 },
  { name: "iPhone 15", width: 390, height: 844 },
  { name: "iPhone 15 Pro", width: 393, height: 852 },
];

async function noHorizontalOverflow(page: Page) {
  const { sw, vw } = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, vw: window.innerWidth }));
  expect(sw, "horizontal overflow").toBeLessThanOrEqual(vw);
}

async function fitsOneScreen(page: Page, what: string) {
  const { h, vh } = await page.evaluate(() => ({ h: document.documentElement.scrollHeight, vh: window.innerHeight }));
  expect(h, `${what} needs scrolling`).toBeLessThanOrEqual(vh + 1);
}

/** Fully on screen and not hidden behind the fixed bar at the bottom. */
async function fullyVisibleAbove(el: Locator, page: Page, bottomBar?: Locator) {
  await expect(el).toBeInViewport({ ratio: 1 });
  if (bottomBar) {
    const a = (await el.boundingBox())!;
    const b = (await bottomBar.boundingBox())!;
    expect(a.y + a.height, "covered by the tab bar").toBeLessThanOrEqual(b.y + 1);
  }
  void page;
}

for (const scheme of ["light", "dark"] as const) {
  for (const phone of PHONES) {
    test(`${phone.name}, ${scheme}: start to Today without scrolling for essentials`, async ({ browser }, info) => {
      test.skip(info.project.name !== "desktop", "Sets its own viewports; one run is enough.");
      const context = await browser.newContext({ viewport: { width: phone.width, height: phone.height }, isMobile: true, hasTouch: true, colorScheme: scheme });
      const page = await context.newPage();
      await page.setExtraHTTPHeaders({ "x-forwarded-for": `10.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250) + 1}` });

      // Landing: one screen, the CTA in view.
      await page.goto("/");
      await fitsOneScreen(page, "Landing");
      await noHorizontalOverflow(page);
      await fullyVisibleAbove(page.getByRole("button", { name: /Start your life/ }), page);
      await page.getByRole("button", { name: /Start your life/ }).click();
      await expect(page).toHaveURL(/\/play\/new/);

      // Onboarding: every step fits, and the way forward is always on screen.
      await fitsOneScreen(page, "Who are you?");
      await page.getByLabel("First name").fill("Ines");
      await page.getByLabel("Last name").fill("Okoro");
      await page.getByRole("button", { name: "Continue" }).click();
      await expect(page.getByRole("heading", { name: "What interests you?" })).toBeVisible();
      await fitsOneScreen(page, "What interests you?");
      await noHorizontalOverflow(page);
      await page.getByRole("radio", { name: /Business/ }).click();
      await fullyVisibleAbove(page.getByRole("button", { name: "Continue" }), page);
      await page.getByRole("button", { name: "Continue" }).click();
      await expect(page.getByRole("heading", { name: "Your life begins" })).toBeVisible();
      await fitsOneScreen(page, "Your life begins");
      // A selector opened still leaves the start button reachable.
      await page.getByRole("button", { name: /School/ }).click();
      await fullyVisibleAbove(page.getByRole("button", { name: "Start my life" }), page);
      await page.getByRole("button", { name: "Start my life" }).click();
      await expect(page).toHaveURL(/\/play\/[0-9a-f-]{36}$/);

      // Today: the decision's choices, the time controls and the tab bar, without scrolling.
      const bar = page.getByRole("navigation", { name: "Game" });
      await expect(bar).toBeInViewport({ ratio: 1 });
      await noHorizontalOverflow(page);
      const decision = page.locator("article[aria-labelledby^='ev-']").first();
      await expect(decision).toBeVisible();
      await fullyVisibleAbove(decision.getByRole("heading"), page, bar);
      await fullyVisibleAbove(decision.locator("button").filter({ hasNotText: /^(More|Less)$/ }).first(), page, bar);
      await expect(page.getByRole("button", { name: /Next day/ })).toBeInViewport({ ratio: 1 });
      for (const link of await bar.getByRole("link").all()) {
        const box = (await link.boundingBox())!;
        expect(box.height, "tap target height").toBeGreaterThanOrEqual(44);
        expect(box.width, "tap target width").toBeGreaterThanOrEqual(44);
      }
      // Fixed bar clears the home indicator area and the page bottom.
      const barBox = (await bar.boundingBox())!;
      expect(barBox.y + barBox.height).toBeLessThanOrEqual(phone.height + 1);

      // Every tab: no sideways overflow, title visible, tab bar still usable.
      for (const name of ["Explore", "People", "Career", "My Life"]) {
        await bar.getByRole("link", { name, exact: true }).click();
        await expect(page.getByRole("heading", { level: 1, name })).toBeInViewport();
        await noHorizontalOverflow(page);
        await expect(bar).toBeInViewport({ ratio: 1 });
      }
      await context.close();
    });
  }
}
