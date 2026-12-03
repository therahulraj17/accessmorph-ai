import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  AdaptiveWorkspace,
  focusWidget,
} from "./components/morph/AdaptiveWorkspace.tsx";
import {
  AccessibilitySettings,
  LayoutFeedback,
} from "./components/morph/PersonalizationControls.tsx";
import { MorphInspector } from "./components/morph/MorphInspector.tsx";
import {
  modules,
  moduleHref,
  parseRoute,
  useLocation,
} from "./components/navigation.ts";
import { Objective } from "./components/Objective.tsx";
import {
  AssignmentDetail,
  AssignmentList,
} from "./components/widgets/Assignments.tsx";
import { formatDay, TextLink } from "./components/widgets/common.tsx";
import { Courses, Overview } from "./components/widgets/Overview.tsx";
import { Calendar, Notes, Practice } from "./components/widgets/Study.tsx";
import { createFixture, getCourse } from "./data/fixtures.ts";
import type { ModuleId } from "./data/workspaceIds.ts";
import { planIntent, type PlanResult } from "./engine/compose.ts";
import type { Intent } from "./engine/intent.ts";
import { eligibleModelGoals } from "./engine/modelIntent.ts";
import { objectiveSuggestions } from "./engine/objectiveSuggestions.ts";
import { resolveContext } from "./engine/context.ts";
import { isWidgetId, type Viewport } from "./engine/registry.ts";
import {
  priorityTarget,
  refreshBlueprint,
  requestMessage,
  requestMorph,
  sameLayout,
  selectionFor,
  studyCourse,
} from "./morph/session.ts";
import {
  rememberLayout,
  restoreLayout,
  type LayoutEntry,
  type LayoutHistory,
} from "./morph/history.ts";
import { rankingFeedback } from "./store/personalization.ts";
import { usePersonalization } from "./store/usePersonalization.ts";
import {
  fetchModelIntent,
  latestInterpretation,
  type InterpretationTiming,
} from "./morph/modelClient.ts";
import { useWorkspace } from "./store/useWorkspace.ts";

const compactMedia = "(max-width: 660px)";
const motionMedia = "(prefers-reduced-motion: reduce)";
const contrastMedia = "(prefers-contrast: more)";
const timingName = "accessmorph:objective-to-commit";

function watchMedia(onChange: () => void) {
  const queries = [
    window.matchMedia(compactMedia),
    window.matchMedia(motionMedia),
    window.matchMedia(contrastMedia),
  ];
  for (const query of queries) query.addEventListener("change", onChange);
  return () => {
    for (const query of queries) query.removeEventListener("change", onChange);
  };
}

function mediaSnapshot() {
  return (
    (window.matchMedia(compactMedia).matches ? 1 : 0) +
    (window.matchMedia(motionMedia).matches ? 2 : 0) +
    (window.matchMedia(contrastMedia).matches ? 4 : 0)
  );
}

export function App() {
  const [now] = useState(() => new Date());
  const { state, warning, dispatch } = useWorkspace(now);
  const {
    state: personal,
    warning: personalWarning,
    update: personalize,
  } = usePersonalization();
  const feedback = useMemo(
    () => rankingFeedback(personal.votes),
    [personal.votes],
  );
  const fixture = useMemo(
    () => createFixture(new Date(state.anchor)),
    [state.anchor],
  );
  const location = useLocation();
  const route = parseRoute(location);
  const media = useSyncExternalStore(watchMedia, mediaSnapshot);
  const viewport: Viewport = media & 1 ? "compact" : "wide";
  const noMotion = !!(media & 2);
  const context = useMemo(
    () => ({
      viewport,
      now,
      fixture,
      workspace: { assignments: state.assignments },
      requirements: { noMotion, keyboard: true },
      preferences: {
        contrast: media & 4 ? ("high" as const) : undefined,
        ...personal.settings,
      },
      pinnedIds: personal.pins,
      feedbackByIntent: feedback,
    }),
    [
      viewport,
      now,
      fixture,
      state.assignments,
      noMotion,
      media,
      personal.settings,
      personal.pins,
      feedback,
    ],
  );
  const configuration = JSON.stringify([
    media,
    personal.settings,
    personal.pins,
  ]);
  const [active, setActive] = useState<
    LayoutEntry & { configuration: string }
  >();
  const [history, setHistory] = useState<LayoutHistory>([]);
  const [attempt, setAttempt] = useState<PlanResult>();
  const [message, setMessage] = useState("");
  const [allowAi, setAllowAi] = useState(false);
  const [pendingAi, setPendingAi] = useState(false);
  const [timing, setTiming] = useState<InterpretationTiming>();
  const [requests] = useState(latestInterpretation);
  const finishModel = useRef<
    | ((
        intent: Intent,
        text: string,
        start: number,
        localMs: number,
        remoteMs: number,
      ) => void)
    | undefined
  >(undefined);
  const activeContext = { ...context, ...active?.selection };
  const live = useMemo(() => {
    if (!active) return undefined;
    return active.configuration === configuration
      ? active.result
      : planIntent(
          active.result.intent,
          { ...context, ...active.selection },
          active.result.blueprint,
        );
  }, [active, configuration, context]);
  const blueprint =
    live?.decision === "apply"
      ? refreshBlueprint(live, activeContext)
      : undefined;
  const resolved = resolveContext(
    activeContext,
    live?.decision === "apply" ? live.intent : undefined,
  );
  const effective = resolved.preferences;
  const adapting = route?.module === "overview" && !!blueprint;
  const activeModule = modules.find(({ id }) => id === route?.module);
  const assignment = fixture.assignments.find(
    ({ id }) => id === route?.assignmentId,
  );
  const title = adapting
    ? "Task workspace"
    : (assignment?.title ??
      (route?.courseId
        ? getCourse(route.courseId).title
        : activeModule?.title) ??
      "Page unavailable");
  const heading = useRef<HTMLHeadingElement>(null);
  const workspace = useRef<HTMLElement>(null);
  const previousLocation = useRef(location);
  const keepObjectiveFocus = useRef(false);
  const lastFocused = useRef<HTMLElement>(null);
  const startedAt = useRef<number | undefined>(undefined);
  const requestContext = useRef({ configuration, location });

  useLayoutEffect(() => {
    const previous = requestContext.current;
    requestContext.current = { configuration, location };
    if (
      (previous.configuration !== configuration ||
        previous.location !== location) &&
      requests.cancel()
    ) {
      setPendingAi(false);
      setMessage("AI interpretation cancelled. Your workspace is unchanged.");
      setTiming((item) => item && { ...item, outcome: "Cancelled" });
    }
  }, [configuration, location, requests]);

  useEffect(
    () => () => {
      requests.cancel();
    },
    [requests],
  );

  useEffect(() => {
    if (previousLocation.current === location) return;
    previousLocation.current = location;
    if (keepObjectiveFocus.current) {
      keepObjectiveFocus.current = false;
      return;
    }
    heading.current?.focus();
    window.scrollTo(0, 0);
  }, [location]);

  useLayoutEffect(() => {
    if (!adapting || !blueprint) return;
    if (startedAt.current !== undefined) {
      performance.clearMeasures(timingName);
      const measure = performance.measure(timingName, {
        start: startedAt.current,
        end: performance.now(),
      });
      if (workspace.current)
        workspace.current.dataset.objectiveCommitMs =
          measure.duration.toFixed(2);
      startedAt.current = undefined;
      setTiming((item) => item && { ...item, commitMs: measure.duration });
    }
    const lost = lastFocused.current;
    if (document.activeElement === document.body && lost && !lost.isConnected) {
      lastFocused.current = null;
      const replacement = lost.id && document.getElementById(lost.id);
      const widget =
        lost.closest<HTMLElement>("[data-widget-id]")?.dataset.widgetId;
      if (replacement instanceof HTMLElement)
        replacement.focus({ preventScroll: true });
      else if (isWidgetId(widget) && document.getElementById(widget))
        focusWidget(widget);
      else heading.current?.focus({ preventScroll: true });
    }
  }, [adapting, blueprint]);

  useLayoutEffect(() => {
    const root = document.documentElement;
    root.dataset.contrast = effective.contrast;
    root.dataset.textScale = String(effective.textScale);
    root.dataset.comfortable = String(!!personal.settings.comfortable);
    root.dataset.focusMode = String(effective.focusMode);
    root.dataset.reducedMotion = String(effective.reducedMotion);
  }, [
    effective.contrast,
    effective.textScale,
    effective.focusMode,
    effective.reducedMotion,
    personal.settings.comfortable,
  ]);

  function currentEntry(): LayoutEntry | null {
    return active && live && blueprint
      ? {
          text: active.text,
          selection: active.selection,
          result: { ...live, blueprint },
        }
      : null;
  }

  function openOverview() {
    if (route?.module !== "overview") {
      keepObjectiveFocus.current = true;
      window.location.hash = moduleHref("overview");
    }
  }

  function applyObjective(
    text: string,
    start: number,
    initial: PlanResult,
    data: InterpretationTiming,
  ) {
    const localStart = performance.now();
    const selection = selectionFor(initial.intent, route ?? undefined);
    const result =
      selection.assignmentId || selection.courseId
        ? planIntent(initial.intent, { ...context, ...selection }, blueprint)
        : initial;
    setTiming({
      ...data,
      localMs: data.localMs + performance.now() - localStart,
    });
    setAttempt(result);
    const message = requestMessage(
      result,
      !!blueprint && sameLayout(blueprint, result.blueprint),
    );
    setMessage(
      result.decision === "apply"
        ? `${message} ${result.intent.source === "model" ? "AI-assisted interpretation." : "Interpreted locally."}`
        : message,
    );
    if (result.decision !== "apply") return false;
    if (!blueprint || !sameLayout(blueprint, result.blueprint))
      setHistory((items) => rememberLayout(items, currentEntry()));
    startedAt.current = start;
    dispatch({ type: "objective.save", text });
    setActive({ text, result, configuration, selection });
    openOverview();
    return true;
  }

  useLayoutEffect(() => {
    finishModel.current = (intent, text, start, localMs, remoteMs) => {
      const resume = performance.now();
      const prepared = planIntent(intent, context, blueprint);
      applyObjective(text, start, prepared, {
        localMs: localMs + performance.now() - resume,
        remoteMs,
        outcome: "Validated model interpretation",
      });
    };
  });

  function cancelModel() {
    if (!requests.cancel()) return;
    setPendingAi(false);
    setMessage("AI interpretation cancelled. Your workspace is unchanged.");
    setTiming((item) => item && { ...item, outcome: "Cancelled" });
  }

  function submitObjective(text: string) {
    requests.cancel();
    setPendingAi(false);
    const start = performance.now();
    const initial = requestMorph(text, context, blueprint);
    const allowed = allowAi ? eligibleModelGoals(text, initial.intent) : [];
    const localMs = performance.now() - start;
    if (!allowed.length)
      return applyObjective(text, start, initial, { localMs });

    const job = requests.start();
    setAttempt(initial);
    setMessage("Interpreting your goal with optional AI…");
    setPendingAi(true);
    setTiming({ localMs, outcome: "Pending" });
    const sentAt = performance.now();
    void fetchModelIntent(text, initial.intent, allowed, job.signal).then(
      (reply) => {
        if (!job.finish()) return;
        const remoteMs = performance.now() - sentAt;
        setPendingAi(false);
        if ("intent" in reply) {
          finishModel.current?.(reply.intent, text, start, localMs, remoteMs);
          return;
        }
        setTiming({ localMs, remoteMs, outcome: reply.message });
        setMessage(
          `${reply.message} Your layout is unchanged. Rephrase for local interpretation or submit again.`,
        );
      },
    );
    return false;
  }

  function undoLayout() {
    cancelModel();
    setTiming(undefined);
    const restored = restoreLayout(history, context);
    setHistory(restored.remaining);
    setActive(
      restored.entry ? { ...restored.entry, configuration } : undefined,
    );
    setAttempt(restored.entry?.result);
    setMessage(
      restored.recovered
        ? "Previous layout was rebuilt for the current settings."
        : "Previous layout restored.",
    );
    openOverview();
    document.getElementById("objective-text")?.focus();
  }

  function restoreDefault() {
    cancelModel();
    setTiming(undefined);
    const entry = currentEntry();
    if (entry) setHistory((items) => rememberLayout(items, entry));
    startedAt.current = undefined;
    setActive(undefined);
    setAttempt(undefined);
    setMessage("Default workspace restored.");
    openOverview();
    document.getElementById("objective-text")?.focus();
  }

  function links(ids: readonly ModuleId[], prioritized = false) {
    return ids.map((id) => (
      <li key={id}>
        <a
          href={moduleHref(
            id,
            prioritized && blueprint
              ? priorityTarget(id, blueprint)
              : undefined,
          )}
          aria-current={id === route?.module ? "page" : undefined}
        >
          {modules.find((item) => item.id === id)?.title}
        </a>
      </li>
    ));
  }

  return (
    <div className="app-shell">
      <button
        className="skip-link"
        type="button"
        onClick={() => heading.current?.focus()}
      >
        Skip to workspace
      </button>
      <aside className="sidebar">
        <a className="wordmark" href={moduleHref("overview")}>
          AccessMorph <span>AI</span>
        </a>
        <nav aria-label="Workspace">
          <p className="nav-label">
            {blueprint ? "For your goal" : "Workspace"}
          </p>
          <ul className="plain-list nav-items">
            {links(
              blueprint?.navigationIds ?? modules.map(({ id }) => id),
              !!blueprint,
            )}
          </ul>
          {blueprint && (
            <details className="all-modules">
              <summary>All modules</summary>
              <ul className="plain-list nav-items">
                {links(blueprint.allModules)}
              </ul>
            </details>
          )}
        </nav>
        <p className="sidebar-footer meta">
          Demo workspace · Sample coursework
        </p>
      </aside>
      <main
        className="workspace"
        id="workspace-content"
        ref={workspace}
        onFocusCapture={(event) => {
          if (event.target instanceof HTMLElement)
            lastFocused.current = event.target;
        }}
      >
        <header className="page-header">
          <div className="header-meta">
            <p className="breadcrumb">
              <a href={moduleHref("overview")}>Workspace</a>
              <span aria-hidden="true">/</span>
              {activeModule && (assignment || route?.courseId) ? (
                <a href={moduleHref(activeModule.id)}>{activeModule.title}</a>
              ) : (
                <span>{activeModule?.title ?? "Unavailable"}</span>
              )}
            </p>
            <time dateTime={now.toISOString()}>{formatDay(now)}</time>
          </div>
          <h1 ref={heading} tabIndex={-1}>
            {title}
          </h1>
          {warning && (
            <p className="storage-warning" role="status">
              {warning}
            </p>
          )}
          {personalWarning && (
            <p className="storage-warning" role="status">
              {personalWarning}
            </p>
          )}
          <Objective
            saved={active?.text ?? state.objective}
            onSubmit={submitObjective}
            allowAi={allowAi}
            onAllowAi={(value) => {
              setAllowAi(value);
              if (!value) cancelModel();
            }}
            onEdit={cancelModel}
            suggestions={objectiveSuggestions(fixture, state.assignments, now)}
          />
          <div className="personalization-toolbar">
            <AccessibilitySettings
              personal={personal}
              effective={effective}
              excluded={resolved.excluded}
              systemMotion={noMotion}
              update={personalize}
            />
            <LayoutFeedback
              blueprint={blueprint}
              goals={
                live
                  ? [...new Set(live.intent.goals.map(({ type }) => type))]
                  : []
              }
              personal={personal}
              update={personalize}
            />
          </div>
          <div
            className={
              message || blueprint || history.length
                ? "morph-summary"
                : "morph-summary idle"
            }
          >
            <p role="status">{message}</p>
            <div className="personalization-actions">
              {pendingAi && (
                <button
                  className="button"
                  type="button"
                  onClick={() => {
                    cancelModel();
                    document.getElementById("objective-text")?.focus();
                  }}
                >
                  Cancel AI interpretation
                </button>
              )}
              {history.length > 0 && (
                <button className="button" type="button" onClick={undoLayout}>
                  Undo layout change
                </button>
              )}
              {blueprint && (
                <button
                  className="button"
                  type="button"
                  onClick={restoreDefault}
                >
                  Return to default workspace
                </button>
              )}
            </div>
          </div>
          {attempt && (
            <MorphInspector
              result={
                attempt.decision === "apply" ? (live ?? attempt) : attempt
              }
              blueprint={blueprint}
              message={message}
              personal={personal}
              resolved={resolved}
              timing={timing}
            />
          )}
        </header>

        {!route && (
          <TextLink href={moduleHref("overview")}>Return to overview</TextLink>
        )}
        {route?.module === "overview" &&
          (blueprint && live ? (
            <AdaptiveWorkspace
              blueprint={blueprint}
              courseId={studyCourse(live.intent, blueprint.courseId)}
              fixture={fixture}
              state={state}
              now={now}
              dispatch={dispatch}
              storageWarning={!!warning}
            />
          ) : (
            <Overview fixture={fixture} state={state} now={now} />
          ))}
        {route?.module === "courses" && (
          <Courses
            fixture={fixture}
            state={state}
            now={now}
            courseId={route.courseId}
          />
        )}
        {route?.module === "assignments" &&
          (assignment ? (
            <AssignmentDetail
              key={assignment.id}
              assignment={assignment}
              state={state}
              now={now}
              dispatch={dispatch}
              storageWarning={!!warning}
            />
          ) : (
            <section
              className="panel reading-width"
              aria-label="All assignments"
            >
              <AssignmentList
                assignments={fixture.assignments}
                state={state}
                now={now}
              />
            </section>
          ))}
        {route?.module === "calendar" && (
          <Calendar fixture={fixture} state={state} now={now} />
        )}
        {route?.module === "notes" && (
          <Notes state={state} dispatch={dispatch} />
        )}
        {route?.module === "practice" && (
          <Practice state={state} dispatch={dispatch} />
        )}
      </main>
    </div>
  );
}
