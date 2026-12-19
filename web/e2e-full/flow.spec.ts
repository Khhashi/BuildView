import { readFileSync } from "node:fs";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

/**
 * Upload to report: start a project, upload two building systems, find a clash
 * in 3D, save it as a finding, work on it, and see it in the report.
 */

/** WCAG 2.1 A and AA problems on the page, outside the WebGL canvas. */
async function accessibilityProblems(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .exclude("canvas")
    .analyze();
  return results.violations.map(
    (v) => `${v.id}: ${v.help} (${v.nodes.length})`,
  );
}

const SAMPLES = path.join(__dirname, "..", "public", "samples");

test.beforeEach(async ({ context, baseURL }) => {
  const cookie = process.env.FULL_FLOW_COOKIE;
  if (!cookie)
    throw new Error("Set FULL_FLOW_COOKIE (see playwright.full.config.ts).");
  const at = cookie.indexOf("=");
  await context.addCookies([
    { name: cookie.slice(0, at), value: cookie.slice(at + 1), url: baseURL! },
  ]);
});

test("from upload to report", async ({ page }) => {
  const name = `Flow ${Date.now()}`;

  await page.goto("/projects");
  await page.getByLabel("Project name").fill(name);
  await page.getByRole("button", { name: "Start project" }).click();
  await expect(page.getByRole("heading", { name })).toBeVisible();

  for (const [system, file] of [
    ["Architecture", "building-architecture.ifc"],
    ["Structure", "building-structural.ifc"],
  ]) {
    await page.getByLabel("Building system").fill(system!);
    await page.getByLabel("IFC file").setInputFiles(path.join(SAMPLES, file!));
    await page.getByRole("button", { name: "Upload" }).click();
    await expect(page.getByText(`Uploaded ${system} version 1.`)).toBeVisible();
  }
  await expect(page.getByText("Architecture v1")).toBeVisible();
  expect(await accessibilityProblems(page)).toEqual([]);

  await page.getByRole("link", { name: "Open 3D model" }).click();
  const clashes = page.getByRole("region", { name: "Clashes" });
  await expect(
    clashes.getByRole("button", { name: /^Clashes \(\d+\)/ }),
  ).toBeVisible();
  await clashes.getByRole("listitem").first().getByRole("button").click();
  await page.getByRole("button", { name: "Make a finding" }).click();
  await expect(page.getByText("Saved as finding #1.")).toBeVisible();

  // One panel is open at a time, so open Findings to see the new one.
  const findings = page.getByRole("region", { name: "Findings" });
  await findings.getByRole("button", { name: /^Findings/ }).click();
  await findings.getByRole("button", { name: /^#1 / }).click();
  await findings.getByLabel("Status").selectOption("in_progress");
  await findings.getByLabel("Comment").fill("Lower the slab by 50 mm.");
  await findings.getByRole("button", { name: "Send" }).click();
  await expect(findings.getByText("Lower the slab by 50 mm.")).toBeVisible();
  await expect(
    findings.getByText(/In progress · Medium priority · 1/),
  ).toBeVisible();
  expect(await accessibilityProblems(page)).toEqual([]);

  await page.goto(page.url().replace(/\/model.*$/, "/report"));
  await expect(
    page.getByRole("heading", { name: "Findings report" }),
  ).toBeVisible();
  await expect(page.getByText(/#1 Slab × Chimney/)).toBeVisible();
  await expect(page.getByText("Lower the slab by 50 mm.")).toBeVisible();
  expect(await accessibilityProblems(page)).toEqual([]);

  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Download CSV" }).click(),
  ]);
  const csv = readFileSync((await download.path())!, "utf8");
  expect(csv).toContain('"1","Slab × Chimney');
  expect(csv).toContain('"In progress"');
  expect(csv).toContain("/model?finding=1");

  await page.getByRole("link", { name: "Show in 3D" }).click();
  await expect(
    page.getByRole("region", { name: "Findings" }).getByLabel("Status"),
  ).toHaveValue("in_progress");
});
