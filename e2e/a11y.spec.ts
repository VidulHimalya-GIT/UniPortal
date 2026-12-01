import { expect, test } from "@playwright/test";
import { ADMIN_EMAIL, STUDENT_EMAIL } from "./global-setup";
import { a11yViolations, signInAs } from "./helpers";

// Axe checks the settled page; entrance motion is covered by the reduced-motion CSS path.
test.use({ reducedMotion: "reduce" });

const STUDENT_PAGES = ["/", "/timetable", "/timetable?view=day&day=tue", "/modules", "/modules/5COSC022C", "/search?q=algorithms", "/planner", "/digest", "/digest?lang=si&range=week"];
const ADMIN_PAGES = ["/admin", "/admin/users", "/admin/roles", "/admin/audit", "/admin/sync"];

test("sign-in page meets WCAG 2.1 AA", async ({ page }) => {
  await page.goto("/signin");
  expect(await a11yViolations(page)).toEqual([]);
});

for (const path of STUDENT_PAGES) {
  test(`student page ${path} meets WCAG 2.1 AA`, async ({ page, context }) => {
    await signInAs(context, STUDENT_EMAIL, "student");
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    expect(await a11yViolations(page)).toEqual([]);
  });
}

for (const path of ADMIN_PAGES) {
  test(`admin page ${path} meets WCAG 2.1 AA`, async ({ page, context }) => {
    await signInAs(context, ADMIN_EMAIL, "system_admin");
    const res = await page.goto(path);
    test.skip(res?.status() === 404, `${path} does not exist`);
    await page.waitForLoadState("networkidle");
    expect(await a11yViolations(page)).toEqual([]);
  });
}

test("Ask UniPortal panel meets WCAG 2.1 AA when open", async ({ page, context }) => {
  await signInAs(context, STUDENT_EMAIL, "student");
  await page.goto("/");
  await page.getByRole("button", { name: "Ask UniPortal" }).click();
  await expect(page.getByRole("dialog", { name: "Ask UniPortal" })).toBeVisible();
  expect(await a11yViolations(page)).toEqual([]);
});

// The dark scheme follows the device setting, so every page is checked in it too.
test.describe("dark scheme", () => {
  test.use({ colorScheme: "dark" });

  test("sign-in page meets WCAG 2.1 AA in dark", async ({ page }) => {
    await page.goto("/signin");
    expect(await a11yViolations(page)).toEqual([]);
  });

  for (const path of STUDENT_PAGES) {
    test(`student page ${path} meets WCAG 2.1 AA in dark`, async ({ page, context }) => {
      await signInAs(context, STUDENT_EMAIL, "student");
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      expect(await a11yViolations(page)).toEqual([]);
    });
  }

  for (const path of ADMIN_PAGES) {
    test(`admin page ${path} meets WCAG 2.1 AA in dark`, async ({ page, context }) => {
      await signInAs(context, ADMIN_EMAIL, "system_admin");
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      expect(await a11yViolations(page)).toEqual([]);
    });
  }
});
