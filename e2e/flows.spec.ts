import { expect, test } from "@playwright/test";
import { ADMIN_EMAIL, STUDENT_EMAIL } from "./global-setup";
import { signInAs } from "./helpers";

test("signed-out visitors are sent to sign in", async ({ page }) => {
  await page.goto("/timetable");
  await expect(page).toHaveURL(/\/signin/);
  await expect(page.getByRole("button", { name: "Continue with Google" })).toBeVisible();
});

test("a rejected non-IIT account sees why", async ({ page }) => {
  await page.goto("/signin?error=AccessDenied");
  await expect(page.getByRole("alert").filter({ hasText: "Only @iit.ac.lk accounts" })).toBeVisible();
});

test.describe("student", () => {
  test.beforeEach(async ({ context }) => signInAs(context, STUDENT_EMAIL, "student"));

  test("dashboard shows notices for their batch and quick links", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Notices" })).toBeVisible();
    await expect(page.getByText("CS Year 2: SDGP group registration")).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Quick links" }).getByRole("link", { name: /Blackboard/ })).toBeVisible();
    // Staff-only link is hidden from students.
    await expect(page.getByRole("link", { name: /Engagement Hub/ })).toHaveCount(0);
  });

  test("timetable shows their group's week and cancelled sessions are marked", async ({ page }) => {
    await page.goto("/timetable?view=week");
    await expect(page.getByRole("heading", { name: "Monday" })).toBeVisible();
    await expect(page.getByText("Client-Server Architectures").first()).toBeVisible();
    await page.getByLabel("Group").selectOption({ label: "G2" });
    await expect(page).toHaveURL(/group=/);
    await expect(page.getByText("Cancelled")).toBeVisible();
  });

  test("timetable is reachable within 3 clicks from the dashboard (NFR2)", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Timetable" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Timetable" })).toBeVisible();
  });

  test("search finds a module and opens it", async ({ page }) => {
    await page.goto("/search");
    await page.getByRole("searchbox").or(page.getByLabel(/Search modules/)).fill("client-server");
    await page.getByRole("button", { name: "Search" }).click();
    await page.getByRole("link", { name: /5COSC022C Client-Server Architectures/ }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Client-Server Architectures" })).toBeVisible();
    await expect(page.getByText("Ms. Ayesha Fernando")).toBeVisible();
  });

  test("cannot open admin pages", async ({ page }) => {
    await page.goto("/admin/sync");
    await expect(page.getByText("You don't have access to this page")).toBeVisible();
    await expect(page.getByText("Connected sheets")).toHaveCount(0);
  });
});

test.describe("admin", () => {
  test.beforeEach(async ({ context }) => signInAs(context, ADMIN_EMAIL, "system_admin"));

  test("CSV upload imports good rows and lists bad ones", async ({ page }) => {
    const id = `E2E${Date.now()}`;
    const csv = [
      "Club ID,Name,Overview,Members,Signup Link",
      `${id}-1,Chess Club,Weekly games,40,https://example.org/chess`,
      `${id}-2,Broken Club,,lots,not a link`,
    ].join("\n");
    await page.goto("/admin/sync");
    await page.getByLabel("Dataset to import").selectOption("clubs");
    await page.getByLabel("CSV file").setInputFiles({ name: "clubs.csv", mimeType: "text/csv", buffer: Buffer.from(csv) });
    await page.getByRole("button", { name: "Import" }).click();
    const run = page.getByRole("row", { name: /clubs\.csv/ }).first();
    await expect(run).toContainText("partial");
    await run.getByText(/problems?/).click();
    await expect(run).toContainText("Row 3, member_count");
    await expect(run).toContainText("Row 3, signup_url");
  });

  test("a role change needs a reason and asks to confirm before saving", async ({ page }) => {
    await page.goto("/admin/users");
    await page.getByLabel(`Role for ${STUDENT_EMAIL}`).selectOption("lecturer");
    const reason = page.getByLabel(`Reason for change`, { exact: true }).and(page.locator("[required]"));
    await expect(reason).toHaveCount(1);
    await reason.fill("Testing the confirm step");
    const row = page.getByRole("row").filter({ hasText: STUDENT_EMAIL });
    await row.getByRole("button", { name: "Save" }).click();
    const confirm = page.getByRole("group", { name: `Confirm role change for ${STUDENT_EMAIL}` });
    await expect(confirm).toContainText("to Lecturer?");
    await confirm.getByRole("button", { name: "Cancel" }).click();
    await expect(confirm).toHaveCount(0);
    await expect(row.getByRole("button", { name: "Save" })).toBeVisible();
  });
});
