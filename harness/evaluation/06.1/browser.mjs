import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { cpus, platform, release } from "node:os";
import { fileURLToPath } from "node:url";
import { createApp } from "../../../server/app.ts";
import { createWorkspace, storageKey } from "../../../src/store/domain.ts";

const require = createRequire(
  new URL("../../../node_modules/.phase06/package.json", import.meta.url),
);
const { chromium } = require("playwright-core");
const axe = require("axe-core");
const executablePath =
  process.env.QA_CHROME ??
  "C:/Program Files/Google/Chrome/Application/chrome.exe";
const now = new Date(2026, 11, 3, 9);
const size = { width: 1440, height: 900 };
const unfinished = "Synthetic unfinished response with the traversal outlined.";
const finalDraft =
  "Synthetic QA response. BFS visits vertices in increasing distance from the source.";
const exam = "Prepare for the Data Structures midterm";
const assignment = "Complete the graph traversal lab";
const screenshots = new URL(
  "../../screenshots/06.1-intent-improvements/",
  import.meta.url,
);
mkdirSync(screenshots, { recursive: true });

const server = createApp().listen(0, "127.0.0.1");
await once(server, "listening");
const url = `http://127.0.0.1:${server.address().port}/`;
const browser = await chromium.launch({ executablePath });
const results = {
  evaluation: "Phase 06.1 scripted production browser comparison",
  environment: {
    node: process.version,
    os: platform(),
    release: release(),
    cpu: cpus()[0]?.model,
    chrome: browser.version(),
    playwright: require("playwright-core/package.json").version,
    axe: axe.version,
  },
  fixtureLocalTime: "2026-12-03 09:00",
  provider: "disabled",
  trials: [],
  checks: [],
  accessibility: [],
  viewports: [],
  screenshots: [],
  console: [],
  network: [],
  intentApiRequests: 0,
};

async function fresh(viewport = size, draft = false) {
  const tab = await browser.newPage({ viewport, locale: "en-US" });
  tab.setDefaultTimeout(5500);
  await tab.clock.setFixedTime(now);
  tab.on("pageerror", (error) => results.console.push(error.message));
  tab.on("console", (message) => {
    if (["warning", "error"].includes(message.type()))
      results.console.push(message.text());
  });
  tab.on("request", (request) => {
    if (new URL(request.url()).pathname === "/api/intent")
      results.intentApiRequests += 1;
  });
  tab.on("requestfailed", (request) =>
    results.network.push({
      path: new URL(request.url()).pathname,
      error: request.failure()?.errorText,
    }),
  );
  tab.on("response", (reply) => {
    if (reply.status() >= 400)
      results.network.push({
        path: new URL(reply.url()).pathname,
        status: reply.status(),
      });
  });
  const state = createWorkspace(now);
  if (draft) state.assignments["graph-traversal"] = { draft: unfinished };
  await tab.addInitScript(
    ({ key, value }) => {
      if (!sessionStorage.getItem("qa:seeded")) {
        localStorage.setItem(key, value);
        sessionStorage.setItem("qa:seeded", "yes");
      }
    },
    { key: storageKey, value: JSON.stringify(state) },
  );
  await tab.goto(url, { waitUntil: "load" });
  await tab.getByRole("heading", { name: "Overview", exact: true }).waitFor();
  return tab;
}

const link = (tab, name) => tab.getByRole("link", { name, exact: true });
const button = (tab, name) => tab.getByRole("button", { name, exact: true });
const disclosure = (tab, name) =>
  tab.locator("summary").filter({ hasText: name });
const editor = (tab) => tab.getByRole("textbox", { name: "Your response" });
const input = (tab) => tab.locator("#objective-text");
const suggestions = (tab) =>
  tab.getByRole("list", { name: "Suggested objectives" });
const suggestion = (tab, name) =>
  suggestions(tab).getByRole("button", { name, exact: true });
const status = (tab, text) =>
  tab
    .locator(".morph-summary")
    .getByRole("status")
    .filter({ hasText: text })
    .waitFor();
const widgetIds = (tab) =>
  tab
    .locator("[data-widget-id]")
    .evaluateAll((list) =>
      list.map((item) => item.getAttribute("data-widget-id")),
    );

async function complete(q, title) {
  await q.tab
    .locator("#assignment-editor")
    .getByText(title, { exact: true })
    .waitFor();
  await q.enter(editor(q.tab), finalDraft);
  await q.click(button(q.tab, "Review draft"));
  const dialog = q.tab.getByRole("dialog", { name: "Review your submission" });
  await dialog.getByText(finalDraft).waitFor();
  await q.click(dialog.getByRole("button", { name: "Confirm submission" }));
  await q.tab.getByRole("heading", { name: "Submission received" }).waitFor();
  assert.ok(
    await q.tab
      .getByText(finalDraft, { exact: true })
      .filter({ visible: true })
      .count(),
  );
}

const tasks = [
  {
    name: "Data Structures midterm preparation",
    objective: exam,
    suggestion: "Prepare for Data Structures midterm",
    run: async (q, adapted) => {
      if (!adapted) await q.click(link(q.tab, "Data Structures"));
      await q.click(disclosure(q.tab, "Tracing graph searches"));
      await q.tab
        .getByText(/Draw the queue for breadth-first search/)
        .waitFor();
    },
  },
  {
    name: "Graph traversal lab completion",
    objective: assignment,
    suggestion: "Complete Graph traversal lab",
    run: async (q, adapted) => {
      if (!adapted) await q.click(link(q.tab, "Open assignment"));
      await complete(q, "Graph traversal lab");
    },
  },
  {
    name: "Upcoming deadline review",
    objective: "Show my calendar and deadlines this week",
    suggestion: "Review upcoming deadlines",
    run: async (q, adapted) => {
      if (!adapted) await q.click(link(q.tab, "Calendar").first());
      const scope = q.tab.locator("#calendar-week");
      for (const title of ["Graph traversal lab", "Heuristic review memo"]) {
        const item = scope
          .getByText(title, { exact: true })
          .filter({ visible: true })
          .first();
        await item.waitFor();
        assert.ok(
          (await item.locator("xpath=..").locator("time").count()) ||
            (await item.locator("xpath=../..").locator("time").count()),
        );
      }
    },
  },
  {
    name: "Statistics revision and design memo completion",
    objective:
      "Revise for the stats midterm tomorrow and finish the heuristic memo by Friday",
    run: async (q, adapted) => {
      if (!adapted) await q.click(link(q.tab, "Applied Statistics"));
      const sheet = disclosure(q.tab, "Confidence interval study sheet");
      await q.click(sheet);
      assert.ok(await sheet.evaluate((item) => item.parentElement.open));
      if (!adapted) {
        await q.click(link(q.tab, "Assignments").first());
        await q.click(link(q.tab, "Heuristic review memo"));
      }
      await complete(q, "Heuristic review memo");
    },
  },
  {
    name: "Resume unfinished assignment",
    objective: "Continue my draft for the graph traversal lab",
    suggestion: "Resume Graph traversal lab",
    draft: true,
    run: async (q, adapted) => {
      if (!adapted) await q.click(link(q.tab, "Continue draft"));
      assert.equal(await editor(q.tab).inputValue(), unfinished);
      await q.enter(editor(q.tab), `${unfinished} Added the comparison.`);
      const saved = await q.tab.evaluate(
        (key) =>
          JSON.parse(localStorage.getItem(key)).assignments["graph-traversal"]
            .draft,
        storageKey,
      );
      assert.equal(saved, `${unfinished} Added the comparison.`);
    },
  },
];

async function compare(task, mode, trial) {
  const tab = await fresh(size, task.draft);
  const row = {
    task: task.name,
    mode,
    trial,
    clicks: 0,
    commands: 0,
    textEntries: 0,
    objectiveCharacters: 0,
    routeTransitions: [],
    completed: false,
    events: [],
  };
  tab.on("framenavigated", (frame) => {
    if (frame === tab.mainFrame())
      row.routeTransitions.push(new URL(frame.url()).hash);
  });
  const record = async (kind, locator, perform) => {
    const target = await locator.evaluate(
      (node) =>
        node.id ||
        node.getAttribute("aria-label") ||
        node.textContent?.trim().replace(/\s+/g, " ").slice(0, 100),
    );
    await perform();
    row.events.push({ kind, target });
  };
  const q = {
    tab,
    click: async (locator) => {
      row.clicks += 1;
      await record("click", locator, () => locator.click());
    },
    enter: async (locator, text) => {
      row.textEntries += 1;
      await record("textEntry", locator, () => locator.fill(text));
    },
    press: async (locator, key) => {
      row.commands += 1;
      await record(`key:${key}`, locator, () => locator.press(key));
    },
  };
  try {
    const start = performance.now();
    if (mode === "adapted") {
      row.objectiveCharacters = task.objective.length;
      await q.enter(input(tab), task.objective);
      await q.press(input(tab), "Enter");
    } else if (mode === "suggestion") {
      await q.click(suggestion(tab, task.suggestion));
    }
    if (mode !== "baseline") await status(tab, /Interpreted locally/);
    await task.run(q, mode !== "baseline");
    row.elapsedMs = Number((performance.now() - start).toFixed(2));
    row.transitions = row.routeTransitions.length + Number(mode !== "baseline");
    row.completed = true;
  } catch (error) {
    row.error = error.message;
    console.error(`${task.name} / ${mode}: ${error.message}`);
  } finally {
    results.trials.push(row);
    await tab.close();
  }
}

function summary() {
  const metrics = (rows) => {
    const good = rows.filter((row) => row.completed);
    const median = (pick) =>
      good.length
        ? good.map(pick).sort((a, b) => a - b)[Math.floor(good.length / 2)]
        : null;
    return {
      completed: good.length,
      attempts: rows.length,
      clicks: median((row) => row.clicks),
      commands: median((row) => row.commands),
      textEntries: median((row) => row.textEntries),
      actions: median((row) => row.clicks + row.commands + row.textEntries),
      transitions: median((row) => row.transitions),
      elapsedMs: median((row) => row.elapsedMs),
    };
  };
  return tasks.map(({ name, suggestion: suggested }) => {
    const byPath = (mode) =>
      metrics(
        results.trials.filter((row) => row.task === name && row.mode === mode),
      );
    return {
      name,
      baseline: byPath("baseline"),
      adapted: byPath("adapted"),
      suggestion: suggested ? byPath("suggestion") : null,
    };
  });
}

async function audit(tab, state) {
  if (!(await tab.evaluate(() => !!window.axe)))
    await tab.addScriptTag({ content: axe.source });
  const { violations, incomplete } = await tab.evaluate(() => window.axe.run());
  const compact = (entries) =>
    entries.map(({ id, nodes }) => ({
      id,
      targets: nodes.flatMap(({ target }) => target),
    }));
  results.accessibility.push({
    state,
    violations: compact(violations),
    incomplete: compact(incomplete),
  });
  assert.equal(violations.length, 0, state);
}

async function capture(tab, name) {
  const file = new URL(`${name}.png`, screenshots);
  await tab.screenshot({
    path: fileURLToPath(file),
    animations: "disabled",
    fullPage: false,
  });
  results.screenshots.push(
    `harness/screenshots/06.1-intent-improvements/${name}.png`,
  );
}

async function checkUi() {
  const tab = await fresh();
  await audit(tab, "default objective suggestions");
  await capture(tab, "desktop-suggestions");
  await tab.keyboard.press("Tab");
  assert.equal(
    await tab.evaluate(() => document.activeElement.textContent),
    "Skip to workspace",
  );
  await tab.keyboard.press("Enter");
  await tab.keyboard.press("Tab");
  assert.equal(
    await tab.evaluate(() => document.activeElement.id),
    "objective-text",
  );
  await tab.keyboard.press("Tab");
  await tab.keyboard.press("Tab");
  const examButton = suggestion(tab, "Prepare for Data Structures midterm");
  assert.equal(
    await examButton.evaluate(
      (el) => el === document.activeElement && el.matches(":focus-visible"),
    ),
    true,
  );
  await tab.keyboard.press("Enter");
  await status(tab, /Interpreted locally/);
  assert.equal(await input(tab).inputValue(), exam);
  assert.equal(
    await examButton.evaluate((el) => el === document.activeElement),
    true,
  );
  await tab.getByRole("checkbox", { name: "Allow optional AI help" }).check();
  await disclosure(tab, "Accessibility settings").click();
  await disclosure(tab, "Pinned components").click();
  await tab.getByRole("checkbox", { name: "Study notes", exact: true }).check();
  await disclosure(tab, "Accessibility settings").click();
  await disclosure(tab, "Layout feedback").click();
  await tab.getByLabel("Feedback for").selectOption("study-resources");
  await button(tab, "Helpful").click();
  await examButton.click();
  await disclosure(tab, "Morph Inspector").click();
  await tab
    .getByText(/Positive explicit feedback changed this score by/)
    .first()
    .waitFor();
  assert.ok(
    await tab
      .locator(".adaptive-primary [data-widget-id='study-notes']")
      .count(),
  );
  const before = await widgetIds(tab);
  await input(tab).fill("Use stronger contrast but keep normal contrast");
  await input(tab).press("Enter");
  await status(tab, /unchanged/);
  assert.deepEqual(await widgetIds(tab), before);
  await audit(tab, "adapted workspace with clarification and inspector");
  await disclosure(tab, "Morph Inspector").click();
  await suggestion(tab, "Complete Graph traversal lab").click();
  await editor(tab).fill(finalDraft);
  await suggestion(tab, "Resume Graph traversal lab").waitFor();
  assert.equal(
    await tab.getByRole("heading", { name: "Submission received" }).count(),
    0,
  );
  await button(tab, "Undo layout change").click();
  assert.deepEqual(await widgetIds(tab), before);
  await tab.reload();
  await suggestion(tab, "Resume Graph traversal lab").click();
  assert.equal(await editor(tab).inputValue(), finalDraft);
  await button(tab, "Review draft").press("Enter");
  const dialog = tab.getByRole("dialog");
  await dialog.waitFor();
  await tab.keyboard.press("Escape");
  await dialog.waitFor({ state: "hidden" });
  assert.equal(await editor(tab).inputValue(), finalDraft);
  assert.equal(
    await tab.getByRole("heading", { name: "Submission received" }).count(),
    0,
  );
  await tab.close();
  results.checks.push(
    "keyboard tab and Enter with visible retained focus, opt-in local path, live status, pins, feedback scores, contradiction preserves layout, undo, draft reload and explicit review",
  );

  for (const [width, height] of [
    [768, 1024],
    [390, 844],
    [360, 800],
  ]) {
    const narrow = await fresh({ width, height }, true);
    if (width === 360) {
      await disclosure(narrow, "Accessibility settings").click();
      await narrow
        .getByRole("combobox", { name: "Contrast", exact: true })
        .selectOption("high");
      await narrow
        .getByRole("combobox", { name: "Text and controls", exact: true })
        .selectOption("1.5");
      await disclosure(narrow, "Accessibility settings").click();
    }
    const actual = await narrow.evaluate(() => ({
      width: innerWidth,
      height: innerHeight,
      scroll: document.documentElement.scrollWidth,
      client: document.documentElement.clientWidth,
    }));
    assert.equal(actual.client, actual.scroll);
    results.viewports.push(actual);
    if (width === 360) {
      await audit(
        narrow,
        "360 pixels, high contrast, 150% text and resume suggestion",
      );
      await capture(narrow, "mobile-suggestions-high-contrast");
    }
    await suggestion(narrow, "Resume Graph traversal lab").click();
    assert.equal(await editor(narrow).inputValue(), unfinished);
    await narrow.close();
  }
}

try {
  await checkUi();
  for (const task of tasks) {
    for (const trial of [1, 2, 3]) {
      const originalOrder =
        trial % 2 === 1 ? ["baseline", "adapted"] : ["adapted", "baseline"];
      for (const mode of originalOrder) await compare(task, mode, trial);
    }
  }
  // Run the suggestion path separately to leave the original pairing intact.
  for (const task of tasks.filter(({ suggestion: name }) => name)) {
    for (const trial of [1, 2, 3]) await compare(task, "suggestion", trial);
  }
  assert.ok(
    results.trials.every(({ completed }) => completed),
    "See failed trial rows",
  );
  assert.equal(results.intentApiRequests, 0);
  assert.deepEqual(results.console, []);
  assert.deepEqual(results.network, []);
} catch (error) {
  results.error = error.stack;
  console.error(error);
  process.exitCode = 1;
} finally {
  results.comparison = summary();
  writeFileSync(
    new URL("browser-results.json", import.meta.url),
    `${JSON.stringify(results, null, 2)}\n`,
  );
  await browser.close();
  server.close();
}
