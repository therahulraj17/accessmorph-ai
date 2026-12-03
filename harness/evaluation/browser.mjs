import assert from "node:assert/strict";
import { once } from "node:events";
import {
  mkdtempSync,
  readFileSync,
  readdirSync,
  writeFileSync,
  mkdirSync,
  rmSync,
} from "node:fs";
import { createRequire } from "node:module";
import { cpus, platform, release, tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import { createApp } from "../../server/app.ts";
import { createWorkspace, storageKey } from "../../src/store/domain.ts";
import { personalizationKey } from "../../src/store/personalization.ts";

const require = createRequire(
  new URL("../../node_modules/.phase06/package.json", import.meta.url),
);
const { chromium } = require("playwright-core");
const axe = require("axe-core");
const executablePath =
  process.env.QA_CHROME ??
  "C:/Program Files/Google/Chrome/Application/chrome.exe";
const mode = process.argv[2] ?? "all";
const evidence = new URL(
  mode === "all"
    ? "browser-results.json"
    : `../../node_modules/.phase06/browser-${mode}.json`,
  import.meta.url,
);
const snapshots = new URL("../screenshots/06-verification/", import.meta.url);
const fixtureClock = new Date(2026, 11, 3, 9);
const defaultSize = { width: 1440, height: 900 };
const exam = "Prepare for the Data Structures midterm";
const assignment = "Complete the graph traversal lab";
const mixed =
  "Revise for the stats midterm tomorrow and finish the heuristic memo by Friday";
const finalDraft =
  "Synthetic QA response. BFS visits vertices in increasing distance from the source.";
const unfinished = "Synthetic unfinished response with the traversal outlined.";
let mockCalls = 0;
const server = createApp({
  timeoutMs: 1800,
  provider: {
    async extract({ text }) {
      mockCalls += 1;
      if (text.includes("timeout")) return new Promise(() => {});
      if (text.includes("bad")) return { goals: [{ type: "execute" }] };
      if (text.includes("slow"))
        await new Promise((resolve) => setTimeout(resolve, 1400));
      return {
        goals: [
          { type: "exam", courseId: "data-structures", assignmentId: null },
        ],
      };
    },
  },
}).listen(0, "127.0.0.1");
await once(server, "listening");
const url = `http://127.0.0.1:${server.address().port}/`;
const assets = new URL("../../dist/assets/", import.meta.url);
const results = {
  fixtureLocalTime: "2026-12-03 09:00",
  environment: {
    node: process.version,
    os: platform(),
    release: release(),
    cpu: cpus()[0]?.model,
    playwright: require("playwright-core/package.json").version,
    axe: axe.version,
  },
  bundle: readdirSync(assets)
    .sort()
    .map((file) => {
      const bytes = readFileSync(new URL(file, assets));
      return { file, bytes: bytes.length, gzipBytes: gzipSync(bytes).length };
    }),
  trials: [],
  timings: {},
  a11y: [],
  viewports: [],
  checks: [],
  screenshots: [],
  console: [],
  network: [],
};
mkdirSync(snapshots, { recursive: true });
const browser = await chromium.launch({ executablePath });
results.environment.chromium = browser.version();

async function fresh(size = defaultSize, config = {}) {
  const tab = await browser.newPage({
    viewport: size,
    locale: "en-US",
    ...config.media,
  });
  tab.setDefaultTimeout(5500);
  if (!config.realTime) await tab.clock.setFixedTime(fixtureClock);
  tab.on("console", (message) => {
    if (["warning", "error"].includes(message.type()))
      results.console.push({ type: message.type(), message: message.text() });
  });
  tab.on("pageerror", (error) =>
    results.console.push({ type: "pageerror", message: error.message }),
  );
  tab.on("response", (response) => {
    if (response.status() >= 400)
      results.network.push({
        path: new URL(response.url()).pathname,
        status: response.status(),
      });
  });
  tab.on("requestfailed", (request) =>
    results.network.push({
      path: new URL(request.url()).pathname,
      error: request.failure()?.errorText,
    }),
  );
  const state = createWorkspace(fixtureClock);
  if (config.draft)
    state.assignments["graph-traversal"] = { draft: unfinished };
  await tab.addInitScript(
    ({ key, value, bad, prefs }) => {
      if (!sessionStorage.getItem("qa:seeded")) {
        localStorage.setItem(key, value);
        if (bad) localStorage.setItem(prefs, "{");
        sessionStorage.setItem("qa:seeded", "yes");
      }
      if ("MutationObserver" in window) {
        const observer = new MutationObserver(() => {
          if (document.querySelector("main h1")) {
            performance.mark("qa:workspace-mounted");
            observer.disconnect();
          }
        });
        observer.observe(document, { childList: true, subtree: true });
      }
    },
    {
      key: storageKey,
      value: config.malformed ? "{" : JSON.stringify(state),
      bad: config.malformed,
      prefs: personalizationKey,
    },
  );
  await tab.goto(url, { waitUntil: "load" });
  await tab.getByRole("heading", { name: "Overview", exact: true }).waitFor();
  return tab;
}

const form = (tab) => tab.locator("#objective");
const input = (tab) => form(tab).getByRole("textbox");
const submit = async (tab, text) => {
  await input(tab).fill(text);
  await input(tab).press("Enter");
};
const status = (tab, pattern) =>
  tab
    .locator(".morph-summary")
    .getByRole("status")
    .filter({ hasText: pattern })
    .waitFor();
const exactLink = (tab, name) => tab.getByRole("link", { name, exact: true });
const disclosure = (tab, name) =>
  tab.locator("summary").filter({ hasText: name });
const button = (tab, name) => tab.getByRole("button", { name, exact: true });
const response = (tab) => tab.getByRole("textbox", { name: "Your response" });
const widgetIds = (tab) =>
  tab
    .locator("[data-widget-id]")
    .evaluateAll((widgets) =>
      widgets.map((widget) => widget.getAttribute("data-widget-id")),
    );

async function capture(tab, name, fullPage = true) {
  await tab.screenshot({
    path: fileURLToPath(new URL(`${name}.png`, snapshots)),
    fullPage,
    animations: "disabled",
  });
  results.screenshots.push(`harness/screenshots/06-verification/${name}.png`);
}

async function audit(tab, state) {
  if (!(await tab.evaluate(() => !!window.axe)))
    await tab.addScriptTag({ content: axe.source });
  const data = await tab.evaluate(() => window.axe.run());
  const details = (entries) =>
    entries.map(({ id, impact, description, nodes }) => ({
      id,
      impact,
      description,
      nodes: nodes.map(({ target, failureSummary }) => ({
        target,
        failureSummary,
      })),
    }));
  results.a11y.push({
    state,
    passes: data.passes.length,
    violations: details(data.violations),
    incomplete: details(data.incomplete),
  });
}

async function widthCheck(tab, state) {
  const sizes = await tab.evaluate(() => ({
    width: innerWidth,
    height: innerHeight,
    client: document.documentElement.clientWidth,
    scroll: document.documentElement.scrollWidth,
  }));
  results.viewports.push({ state, ...sizes });
  assert.equal(sizes.scroll, sizes.client, state);
}

function percentile(values, quantile) {
  const ordered = [...values].sort((a, b) => a - b);
  return ordered[Math.ceil(ordered.length * quantile) - 1];
}

const tasks = [
  {
    name: "Data Structures midterm preparation",
    objective: exam,
    run: async (q, adapted) => {
      if (!adapted) await q.click(exactLink(q.tab, "Data Structures"));
      await q.click(disclosure(q.tab, "Tracing graph searches"));
      await q.tab
        .getByText(/Draw the queue for breadth-first search/)
        .waitFor();
    },
  },
  {
    name: "Graph traversal lab completion",
    objective: assignment,
    run: async (q, adapted) => {
      if (!adapted) await q.click(exactLink(q.tab, "Open assignment"));
      await complete(q, "Graph traversal lab");
    },
  },
  {
    name: "Upcoming deadline review",
    objective: "Show my calendar and deadlines this week",
    run: async (q, adapted) => {
      if (!adapted) await q.click(exactLink(q.tab, "Calendar").first());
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
    objective: mixed,
    run: async (q, adapted) => {
      if (!adapted) await q.click(exactLink(q.tab, "Applied Statistics"));
      await q.click(disclosure(q.tab, "Confidence interval study sheet"));
      assert.equal(
        await disclosure(q.tab, "Confidence interval study sheet").evaluate(
          (el) => el.parentElement.open,
        ),
        true,
      );
      if (!adapted) {
        await q.click(exactLink(q.tab, "Assignments").first());
        await q.click(exactLink(q.tab, "Heuristic review memo"));
      }
      await complete(q, "Heuristic review memo");
    },
  },
  {
    name: "Resume unfinished assignment",
    objective: "Continue my draft for the graph traversal lab",
    draft: true,
    run: async (q, adapted) => {
      if (!adapted) await q.click(exactLink(q.tab, "Continue draft"));
      assert.equal(await response(q.tab).inputValue(), unfinished);
      await q.enter(response(q.tab), `${unfinished} Added the comparison.`);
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

async function complete(q, title) {
  await q.tab
    .locator("#assignment-editor")
    .getByText(title, { exact: true })
    .waitFor();
  await q.enter(response(q.tab), finalDraft);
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

async function compare(task, mode, trial) {
  const adapted = mode === "adapted";
  const tab = await fresh(defaultSize, { draft: task.draft });
  const row = {
    task: task.name,
    mode,
    trial,
    clicks: 0,
    commands: 0,
    textEntries: 0,
    objectiveCharacters: 0,
    transitions: 0,
    completed: false,
    events: [],
  };
  const record = async (kind, locator, act) => {
    const label = await locator.evaluate(
      (element) =>
        element.id ||
        element.getAttribute("aria-label") ||
        element.textContent?.trim().replace(/\s+/g, " ").slice(0, 100),
    );
    await act();
    row.events.push({ kind, target: label });
  };
  const context = {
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
  const transitions = [];
  tab.on("framenavigated", (frame) => {
    if (frame === tab.mainFrame()) transitions.push(new URL(frame.url()).hash);
  });
  try {
    const start = performance.now();
    if (adapted) {
      row.objectiveCharacters = task.objective.length;
      await context.enter(input(tab), task.objective);
      await context.press(input(tab), "Enter");
      await status(tab, /Interpreted locally/);
    }
    await task.run(context, adapted);
    row.elapsedMs = Math.round((performance.now() - start) * 100) / 100;
    row.routeTransitions = transitions;
    row.transitions = transitions.length + (adapted ? 1 : 0);
    row.completed = true;
  } catch (error) {
    row.error = error.message;
  } finally {
    results.trials.push(row);
    if (row.error)
      console.error(`${task.name} / ${mode} #${trial}: ${row.error}`);
    await tab.close();
  }
}

function summarizeTrials() {
  const summary = (rows) => {
    const completed = rows.filter((row) => row.completed);
    const median = (pick) =>
      completed.length ? percentile(completed.map(pick), 0.5) : null;
    return {
      successful: completed.length,
      attempts: rows.length,
      medianClicks: median((row) => row.clicks),
      medianCommands: median((row) => row.commands),
      medianTextEntries: median((row) => row.textEntries),
      medianTotalActions: median(
        (row) => row.clicks + row.commands + row.textEntries,
      ),
      medianTransitions: median((row) => row.transitions),
      medianElapsedMs: median((row) => row.elapsedMs),
    };
  };
  return tasks.map(({ name }) => {
    const rows = results.trials.filter(({ task }) => task === name);
    const baseline = summary(rows.filter((row) => row.mode === "baseline"));
    const adapted = summary(rows.filter((row) => row.mode === "adapted"));
    const change = (metric) =>
      !baseline[metric] || adapted[metric] === null
        ? null
        : Math.round(
            ((baseline[metric] - adapted[metric]) / baseline[metric]) * 1000,
          ) / 10;
    return {
      name,
      baseline,
      adapted,
      actionReductionPercent: change("medianTotalActions"),
      scriptedTimeReductionPercent: change("medianElapsedMs"),
    };
  });
}

async function measure() {
  const initialSamples = [];
  for (let i = 0; i < 7; i += 1) {
    const coldTab = await fresh(defaultSize, { realTime: true });
    initialSamples.push(
      await coldTab.evaluate(() => {
        const entry = performance.getEntriesByType("navigation")[0];
        const resources = performance.getEntriesByType("resource");
        return {
          domContentLoadedMs: entry.domContentLoadedEventEnd,
          loadMs: entry.loadEventEnd,
          workspaceMountedMs: performance.getEntriesByName(
            "qa:workspace-mounted",
          )[0]?.startTime,
          transferBytes:
            entry.transferSize +
            resources.reduce(
              (total, resource) => total + resource.transferSize,
              0,
            ),
        };
      }),
    );
    await coldTab.close();
  }
  const tab = await fresh(defaultSize, { realTime: true });
  const warmup = 10;
  const samples = [];
  for (let i = 0; i < warmup + 60; i += 1) {
    const text = i % 2 ? exam : assignment;
    await submit(tab, text);
    await status(tab, /Interpreted locally/);
    const ms = await tab.evaluate(
      () =>
        performance.getEntriesByName("accessmorph:objective-to-commit").at(-1)
          ?.duration,
    );
    assert.ok(ms > 0);
    if (i >= warmup) samples.push(ms);
  }
  results.timings = {
    initial: {
      medianLoadMs: percentile(
        initialSamples.map(({ loadMs }) => loadMs),
        0.5,
      ),
      medianMountedMs: percentile(
        initialSamples.map(({ workspaceMountedMs }) => workspaceMountedMs),
        0.5,
      ),
      samples: initialSamples,
    },
    commit: {
      warmup,
      iterations: samples.length,
      medianMs: percentile(samples, 0.5),
      p95Ms: percentile(samples, 0.95),
      samples,
    },
  };
  await tab.close();
}

async function verification() {
  const tab = await fresh();
  await widthCheck(tab, "desktop default");
  await capture(tab, "01-default-1440");
  await audit(tab, "default");
  await tab.keyboard.press("Tab");
  assert.equal(
    await tab.evaluate(() => document.activeElement.textContent),
    "Skip to workspace",
  );
  assert.notEqual(
    await tab.evaluate(
      () => getComputedStyle(document.activeElement).outlineStyle,
    ),
    "none",
  );
  await tab.keyboard.press("Enter");
  assert.equal(await tab.evaluate(() => document.activeElement.tagName), "H1");
  await tab.keyboard.press("Tab");
  assert.equal(
    await tab.evaluate(() => document.activeElement.id),
    "objective-text",
  );
  await tab.keyboard.insertText(exam);
  await tab.keyboard.press("Enter");
  await status(tab, /Interpreted locally/);
  assert.equal(
    await tab.evaluate(() => document.activeElement.id),
    "objective-text",
  );
  await capture(tab, "02-exam-1440");
  await disclosure(tab, "Morph Inspector").click();
  await audit(tab, "exam and inspector");
  await capture(tab, "07-inspector-1440", false);
  await disclosure(tab, "Morph Inspector").click();
  await disclosure(tab, "Layout feedback").click();
  await tab.getByLabel("Feedback for").selectOption("study-resources");
  await button(tab, "Helpful").click();
  await submit(tab, exam);
  await disclosure(tab, "Morph Inspector").click();
  await tab
    .getByText(/Positive explicit feedback changed this score by/)
    .first()
    .scrollIntoViewIfNeeded();
  await capture(tab, "08-feedback-1440", false);
  await button(tab, "Clear feedback").click();
  await tab.getByText("0 saved ratings across goal categories.").waitFor();
  await tab.close();
  results.checks.push(
    "keyboard skip, focus outline and order, live-status DOM, retained input focus, feedback applied and reset",
  );

  const assignmentTab = await fresh({ width: 768, height: 1024 });
  await submit(assignmentTab, assignment);
  await status(assignmentTab, /Interpreted locally/);
  await widthCheck(assignmentTab, "tablet assignment");
  await response(assignmentTab).fill(finalDraft);
  await capture(assignmentTab, "03-assignment-768");
  const review = button(assignmentTab, "Review draft");
  await review.press("Enter");
  await audit(assignmentTab, "assignment confirmation");
  await capture(assignmentTab, "09-confirmation-768", false);
  await assignmentTab.keyboard.press("Escape");
  assert.equal(
    await review.evaluate((el) => el === document.activeElement),
    true,
  );
  assert.equal(await response(assignmentTab).inputValue(), finalDraft);
  await submit(assignmentTab, mixed);
  await button(assignmentTab, "Undo layout change").click();
  await response(assignmentTab).waitFor();
  assert.equal(await response(assignmentTab).inputValue(), finalDraft);
  await assignmentTab.reload();
  await exactLink(assignmentTab, "Continue draft").click();
  assert.equal(await response(assignmentTab).inputValue(), finalDraft);
  await review.press("Enter");
  await assignmentTab
    .getByRole("dialog")
    .getByRole("button", { name: "Confirm submission" })
    .press("Enter");
  await assignmentTab
    .getByRole("heading", { name: "Submission received" })
    .waitFor();
  await assignmentTab.reload();
  await assignmentTab
    .getByRole("heading", { name: "Submission received" })
    .waitFor();
  results.checks.push(
    "keyboard review, Escape focus return, draft survives morph/undo/reload, explicit confirmation persists",
  );
  await assignmentTab.close();

  const phone = await fresh({ width: 390, height: 844 });
  await submit(phone, mixed);
  await status(phone, /Interpreted locally/);
  await widthCheck(phone, "phone mixed");
  await audit(phone, "mixed");
  await capture(phone, "04-mixed-390");
  await disclosure(phone, "Accessibility settings").click();
  await audit(phone, "preferences open");
  await capture(phone, "05-preferences-390");
  await phone.close();

  const narrow = await fresh(
    { width: 360, height: 800 },
    { media: { reducedMotion: "reduce" } },
  );
  await disclosure(narrow, "Accessibility settings").click();
  await narrow
    .getByRole("combobox", { name: /^Contrast/ })
    .selectOption("high");
  await narrow.getByLabel("Text and controls").selectOption("1.5");
  await narrow
    .getByRole("combobox", { name: /^Focus mode/ })
    .selectOption("true");
  await narrow.getByRole("combobox", { name: /^Motion/ }).selectOption("false");
  await disclosure(narrow, "Pinned components").click();
  await narrow
    .getByRole("checkbox", { name: "Practice quiz", exact: true })
    .check();
  await submit(narrow, mixed);
  await status(narrow, /Interpreted locally/);
  await disclosure(narrow, "Accessibility settings").click();
  await widthCheck(narrow, "360 mixed high contrast and focus");
  const preferences = await narrow
    .locator("html")
    .evaluate((element) => ({ ...element.dataset }));
  assert.deepEqual(
    [
      preferences.contrast,
      preferences.textScale,
      preferences.focusMode,
      preferences.reducedMotion,
    ],
    ["high", "1.5", "true", "true"],
  );
  assert.ok(!(await widgetIds(narrow)).includes("practice-quiz"));
  await audit(narrow, "360 high contrast, enlarged text and focus");
  await capture(narrow, "06-contrast-focus-360");
  await narrow.emulateMedia({ forcedColors: "active" });
  assert.ok(
    await narrow.evaluate(() => matchMedia("(forced-colors: active)").matches),
  );
  await widthCheck(narrow, "360 forced colors emulation");
  results.forcedColorsButton = await button(
    narrow,
    "Arrange workspace",
  ).evaluate((element) => {
    const { color, backgroundColor, borderColor } = getComputedStyle(element);
    const light = (rgb) => {
      const channels = rgb
        .match(/\d+(?:\.\d+)?/g)
        .slice(0, 3)
        .map((value) => {
          const channel = Number(value) / 255;
          return channel <= 0.04045
            ? channel / 12.92
            : ((channel + 0.055) / 1.055) ** 2.4;
        });
      return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
    };
    const pair = [light(color), light(backgroundColor)].sort((a, b) => b - a);
    return {
      color,
      backgroundColor,
      borderColor,
      ratio: (pair[0] + 0.05) / (pair[1] + 0.05),
    };
  });
  assert.ok(results.forcedColorsButton.ratio >= 4.5);
  await audit(narrow, "forced colors emulation");
  await capture(narrow, "11-forced-colors-360");
  await disclosure(narrow, "Accessibility settings").click();
  await button(narrow, "Reset accessibility settings").click();
  await button(narrow, "Clear pins").click();
  await narrow.close();
  results.checks.push(
    "high contrast, 150% text, focus mode, motion precedence, incompatible pin, settings and pin reset, Chromium forced-colors emulation",
  );

  const bad = await fresh(defaultSize, { malformed: true });
  assert.ok(await bad.locator(".storage-warning").count());
  await submit(bad, "");
  await status(bad, /Enter a goal/);
  await input(bad).fill("x".repeat(501));
  assert.ok((await input(bad).inputValue()).length <= 500);
  await submit(bad, assignment);
  await status(bad, /Interpreted locally/);
  const retained = await widgetIds(bad);
  for (const text of [
    "Count to forty in French",
    "Use high contrast and standard contrast",
  ]) {
    await submit(bad, text);
    await status(bad, /unchanged/);
    assert.deepEqual(await widgetIds(bad), retained);
  }
  await bad.close();
  results.checks.push(
    "malformed domain and preference storage, empty and capped objectives, unsupported and contradictory objectives preserve widget order",
  );
}

async function mockVerification() {
  const tab = await fresh();
  await submit(tab, exam);
  await status(tab, /Interpreted locally/);
  assert.equal(mockCalls, 0);
  const initial = await widgetIds(tab);
  await form(tab)
    .getByRole("checkbox", { name: "Allow optional AI help" })
    .check();
  const weak = "My graph traversal midterm is looming";
  await submit(tab, weak);
  await status(tab, /AI-assisted interpretation/);
  for (const [suffix, message] of [
    ["timeout", /timed out/],
    ["bad", /did not pass validation/],
  ]) {
    await submit(tab, `${weak} ${suffix}`);
    await status(tab, message);
    assert.deepEqual(await widgetIds(tab), initial);
  }
  await submit(tab, `${weak} slow`);
  await status(tab, /Interpreting your goal/);
  await submit(tab, assignment);
  await status(tab, /Interpreted locally/);
  await response(tab).waitFor();
  await tab.waitForTimeout(1500); // Let the deliberate 1.4 s mock delay elapse.
  await response(tab).waitFor();
  assert.equal(mockCalls, 4);
  results.mockProvider = {
    live: false,
    calls: mockCalls,
    verified: [
      "success",
      "timeout fallback",
      "invalid output fallback",
      "stale response",
      "clear objectives bypass provider",
    ],
  };
  await tab.close();
}

async function browserZoom() {
  const profileRoot = tmpdir();
  const args = ["--window-size=1440,900", "--force-device-scale-factor=1"];
  const zooms = [];
  for (const zoom of [1, 2]) {
    const profile = mkdtempSync(join(profileRoot, "accessmorph-zoom-"));
    mkdirSync(join(profile, "Default"));
    writeFileSync(
      join(profile, "Default", "Preferences"),
      JSON.stringify({
        partition: {
          default_zoom_level: { x: Math.log(zoom) / Math.log(1.2) },
        },
      }),
    );
    const context = await chromium.launchPersistentContext(profile, {
      executablePath,
      viewport: null,
      args,
    });
    try {
      const tab = context.pages()[0];
      await tab.goto(url);
      await tab
        .getByRole("heading", { name: "Overview", exact: true })
        .waitFor();
      const initial = await tab.evaluate(() => ({
        cssWidth: innerWidth,
        cssHeight: innerHeight,
        dpr: devicePixelRatio,
      }));
      assert.equal(initial.dpr, zoom);
      await widthCheck(tab, `Chrome browser zoom ${zoom * 100}% overview`);
      await submit(tab, assignment);
      await status(tab, /Interpreted locally/);
      await widthCheck(tab, `Chrome browser zoom ${zoom * 100}% assignment`);
      await response(tab).fill(finalDraft);
      await button(tab, "Review draft").press("Enter");
      await tab
        .getByRole("dialog", { name: "Review your submission" })
        .waitFor();
      await widthCheck(tab, `Chrome browser zoom ${zoom * 100}% modal`);
      if (zoom === 2) await capture(tab, "10-chrome-zoom-200", false);
      await tab.keyboard.press("Escape");
      await response(tab).waitFor();
      zooms.push({
        percent: zoom * 100,
        ...initial,
        assignmentReviewDismissed: true,
      });
    } finally {
      await context.close();
      if (dirname(profile) === profileRoot)
        rmSync(profile, {
          recursive: true,
          force: true,
          maxRetries: 3,
          retryDelay: 100,
        });
    }
  }
  assert.equal(zooms[0].cssWidth, zooms[1].cssWidth * 2);
  results.zoom = zooms;
}

try {
  if (mode !== "audit") {
    for (const task of tasks) {
      for (let trial = 1; trial <= 3; trial += 1) {
        for (const method of trial % 2
          ? ["baseline", "adapted"]
          : ["adapted", "baseline"])
          await compare(task, method, trial);
      }
    }
    await measure();
  }
  if (mode !== "benchmark") {
    await verification();
    await mockVerification();
    await browserZoom();
  }
  assert.ok(
    results.trials.every(({ completed }) => completed),
    "See failing trial rows",
  );
} catch (error) {
  results.error = error.stack;
  process.exitCode = 1;
  console.error(error);
} finally {
  if (results.trials.length) results.comparison = summarizeTrials();
  writeFileSync(evidence, `${JSON.stringify(results, null, 2)}\n`);
  await browser.close();
  server.close();
}
