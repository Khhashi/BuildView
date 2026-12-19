import path from "node:path";
import { expect, test, type Page } from "@playwright/test";

const SAMPLES = path.join(__dirname, "..", "public", "samples");

/** Fails the test if the page throws a JavaScript error. */
function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  return errors;
}

test("open the sample project and show a clash in 3D", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/");
  await page
    .getByRole("navigation", { name: "Main" })
    .getByRole("link", { name: "Projects" })
    .click();
  await page.getByRole("link", { name: /^Sample building A small/ }).click();
  await page.getByRole("link", { name: "Open 3D model" }).click();

  await expect(page.getByRole("toolbar", { name: "Camera" })).toBeVisible();
  await expect(page.locator("canvas")).toBeVisible();
  await expect(page.getByRole("combobox", { name: "Floor" })).toHaveValue("");

  const clashes = page.getByRole("region", { name: "Clashes" });
  await expect(
    clashes.getByRole("button", { name: "Clashes (27)" }),
  ).toBeVisible();
  const first = clashes.getByRole("listitem").first().getByRole("button");
  await first.click();
  await expect(first).toHaveAttribute("aria-current", "true");
  await expect(clashes.getByRole("alert")).toHaveCount(0);

  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Save image" }).click();
  expect((await download).suggestedFilename()).toMatch(/\.png$/);
  const section = page.getByRole("combobox", { name: "Section" });
  await section.selectOption("horizontal");
  await page.getByRole("slider", { name: "Section position" }).fill("30");
  await section.selectOption("off");
  await expect(page.getByRole("slider")).toHaveCount(0);

  expect(errors).toEqual([]);
});

test("version 2 lists what changed since version 1", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/projects/sample-building-v2/model");

  const changes = page.getByRole("region", { name: "Changes" });
  await expect(changes).toContainText("1 added, 2 changed, 1 removed");
  await changes.getByRole("button", { name: /kitchen/ }).click();
  await expect(
    changes.getByRole("button", { name: /kitchen/ }),
  ).toHaveAttribute("aria-current", "true");
  await expect(changes.getByRole("alert")).toHaveCount(0);

  // The removed wall is shown from version 1, which loads hidden.
  await changes.getByRole("button", { name: /plumbing wall/ }).click();
  await expect(
    changes.getByRole("button", { name: /plumbing wall/ }),
  ).toHaveAttribute("aria-current", "true");
  await expect(changes.getByRole("alert")).toHaveCount(0);
  await expect(page.getByLabel("Architecture (previous)")).toHaveCount(0);

  expect(errors).toEqual([]);
});

test("open IFC files from the computer", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/viewer");
  const input = page.locator('input[type="file"]');

  await input.setInputFiles({
    name: "plan.dwg",
    mimeType: "application/acad",
    buffer: Buffer.from("x"),
  });
  await expect(page.getByText(/Only \.ifc files can be opened/)).toBeVisible();

  await input.setInputFiles([
    path.join(SAMPLES, "building-architecture.ifc"),
    path.join(SAMPLES, "building-hvac.ifc"),
  ]);
  await expect(
    page.getByText("building-architecture.ifc (139 kB)"),
  ).toBeVisible();
  await expect(page.getByRole("toolbar", { name: "Camera" })).toBeVisible();

  expect(errors).toEqual([]);
});

test("an unknown project shows a clear page", async ({ page }) => {
  await page.goto("/projects/does-not-exist");

  await expect(
    page.getByRole("heading", { name: "Project not found" }),
  ).toBeVisible();
});
