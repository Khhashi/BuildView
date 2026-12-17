import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

/**
 * Automatic accessibility checks (WCAG 2.1 A and AA rules from axe-core) on the
 * main pages. They catch missing labels, low contrast and broken structure; they
 * do not replace trying the pages with a keyboard and a screen reader.
 */

const PAGES = [
  { name: "home", path: "/" },
  { name: "projects", path: "/projects" },
  { name: "project", path: "/projects/sample-building" },
  { name: "open files", path: "/viewer" },
  { name: "sign in", path: "/sign-in" },
];

for (const { name, path } of PAGES) {
  test(`the ${name} page has no accessibility problems`, async ({ page }) => {
    await page.goto(path);
    await expect(page.locator("main")).toBeVisible();

    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();

    expect(
      results.violations.map((v) => `${v.id}: ${v.help} (${v.nodes.length})`),
    ).toEqual([]);
  });
}

test("the 3D model page has no accessibility problems around the viewer", async ({
  page,
}) => {
  await page.goto("/projects/sample-building/model");
  await expect(page.getByRole("button", { name: /^Clashes \(/ })).toBeVisible();

  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    // The canvas itself is drawn by WebGL and is described by the panels around it.
    .exclude("canvas")
    .analyze();

  expect(
    results.violations.map((v) => `${v.id}: ${v.help} (${v.nodes.length})`),
  ).toEqual([]);
});
