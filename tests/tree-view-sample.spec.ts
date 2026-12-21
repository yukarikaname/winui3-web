import { test, expect } from "@playwright/test";

test("ExplorerItemTemplateSelector renders folders, files and their expanded children", async ({
  page,
}) => {
  await page.goto("/index.html?w=1200&h=800&theme=light&page=TreeView");
  const tree = page.locator('[data-x-name="FileTree"]');
  const documents = tree.locator('[value="Documents"]');
  const projects = tree.locator('[value="Projects"]');
  await expect(documents).toBeVisible();
  await expect(projects).toBeVisible();
  await expect(documents).toHaveAttribute("expanded", "");
  await expect(projects).toHaveAttribute("expanded", "");
  await expect(documents.locator("img").first()).toHaveAttribute("width", "20");
  await expect(documents.locator("img").first()).toHaveAttribute(
    "src",
    /Assets\/SampleMedia\/folder\.png$/,
  );
  await expect(documents.locator("img").first()).toHaveJSProperty("naturalWidth", 281);
  await expect(documents.locator('[value="ProjectProposal"]')).toContainText("ProjectProposal");
  await expect(documents.locator('[value="BudgetReport"]')).toContainText("BudgetReport");
  await expect(projects.locator('[value="Project Plan"]')).toContainText("Project Plan");
  /* E8A5 draws as a committed icon-set outline, not a font glyph -- the Segoe font the
     gallery relies on does not exist outside Windows. */
  await expect(documents.locator(".x-glyph").first().locator("svg")).toHaveCount(1);
  await documents.locator(".chevron").first().click();
  await expect(documents).not.toHaveAttribute("expanded", "");
  await expect(documents.locator('[value="ProjectProposal"]')).toBeHidden();
  await documents.locator(".chevron").first().click();
  await expect(documents).toHaveAttribute("expanded", "");
  await expect(documents.locator('[value="ProjectProposal"]')).toBeVisible();
  await expect(
    page.locator('.sample-frame [data-type="ExplorerItemTemplateSelector"]'),
  ).toHaveCount(0);
});

test("DataSource also fills TreeView1 and both Work trees with Multiple selection", async ({
  page,
}) => {
  await page.goto("/index.html?w=1200&h=800&theme=light&page=TreeView");
  const dataBound = page.locator('[data-x-name="TreeView1"]');
  await expect(dataBound.locator('[value="Documents"]')).toContainText("Documents");
  await expect(dataBound.locator('[value="ProjectProposal"]')).toContainText("ProjectProposal");
  await expect(dataBound.locator("img")).toHaveCount(0);
  await expect(dataBound.locator('[value="Project Plan"]')).toContainText("Project Plan");

  const work = page.locator('[data-x-name="sampleTreeView2"]');
  await expect(work).toHaveAttribute("selection-mode", "Multiple");
  await expect(work.locator('[value="Work Documents"]')).toBeVisible();
  await expect(work.locator('[value="Personal Documents"]')).toBeVisible();
  await expect(work.locator('[value="Home Remodel"]')).toBeVisible();
  await expect(work.locator('[value="Contractor Contact Info"]')).toBeVisible();
  await work.locator('[value="XYZ Functional Spec"] .row').click();
  await work.locator('[value="Feature Schedule"] .row').click();
  await expect(work.locator('[value="XYZ Functional Spec"]')).toHaveAttribute("selected", "");
  await expect(work.locator('[value="Feature Schedule"]')).toHaveAttribute("selected", "");
});
