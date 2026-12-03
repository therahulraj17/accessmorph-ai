import {
  assignmentSpecs,
  courses,
  type AssignmentId,
  type CourseId,
} from "../data/fixtures.ts";

export const goalTypes = [
  "overview",
  "exam",
  "assignment",
  "deadlines",
  "planning",
  "course",
  "notes",
  "practice",
] as const;
export type GoalType = (typeof goalTypes)[number];
export const maxObjectiveLength = 500;
export const minimumConfidence = 0.55;

export type Preferences = {
  contrast: "standard" | "high";
  textScale: 1 | 1.25 | 1.5;
  reducedMotion: boolean;
  focusMode: boolean;
};

export type TimeConstraint =
  | {
      kind:
        | "today"
        | "tonight"
        | "tomorrow"
        | "day-after-tomorrow"
        | "next-few-days"
        | "this-week"
        | "next-week";
    }
  | { kind: "weekday"; day: number }
  | { kind: "date"; date: string };

export type Goal = {
  type: GoalType;
  weight: number;
  urgency: number;
  courseId?: CourseId;
  assignmentId?: AssignmentId;
  times: TimeConstraint[];
};

type Clarification =
  | "empty"
  | "too-long"
  | "unsupported"
  | "low-confidence"
  | "contradictory"
  | "ambiguous-target"
  | "ambiguous-time"
  | "partial"
  | "unavailable-practice";

export type Intent = {
  source: "rules" | "model";
  goals: Goal[];
  urgency: number;
  confidence: number;
  courseId?: CourseId;
  preferences: Partial<Preferences>;
  needsClarification: boolean;
  clarification?: Clarification;
};

const rules: Record<GoalType, RegExp> = {
  overview:
    /\b(?:overview|dashboard|big picture|at a glance|what(?:'s| is) on my plate|what(?:'s| is) happening|workspace home)\b/g,
  exam: /\b(?:midterms?|exams?|finals?|test prep|(?:study|revise|revision|review|prepare) for (?:my |the |a )?(?:[\w ]{0,34} )?test)\b/g,
  assignment:
    /\b(?:assignments?|homework|coursework|worksheets?|hand (?:it |the lab )?in|turn (?:it |the lab )?in|upload (?:my |the )?draft|submit|submission|draft|lab report)\b/g,
  deadlines:
    /\b(?:deadlines?|due dates?|overdue|past due|late work|what (?:is|are|counts as) due|what's due|(?:coming|comes) due|due (?:today|tomorrow|first|next)|upcoming due)\b/g,
  planning:
    /\b(?:calendar|schedules?|timetable|time block|study plan|plan (?:my |the |for )?(?!assignment\b)(?:week|day|study|tomorrow|today)|(?:organize|map out) (?:my |the )?(?:school )?week|put (?:my |the )?(?:school )?week in order|when (?:are|is) my (?:classes|class))\b/g,
  course:
    /\b(?:courses?|modules?|classes|open (?:my )?class|syllabus|course materials|instructors?|who teaches)\b/g,
  notes:
    /\b(?:notes?|jot down|write up what|lecture summary|lecture takeaways|record (?:my|the) lecture)\b/g,
  practice:
    /\b(?:practice(?: questions?| problems?| quiz)?|quiz(?:zes)?|test myself|self[- ]?check|mock (?:test|exam))\b/g,
};

const courseAliases: Record<CourseId, RegExp> = {
  "data-structures": /\b(?:data[ -]structures|cs[ -]*204|dsa)\b/,
  "interaction-design":
    /\b(?:interaction[ -]design|des[ -]*210|ux design|design studio|studio critique)\b/,
  "applied-statistics":
    /\b(?:applied[ -]statistics|sta[ -]*201|statistics|stats)\b/,
};

const assignmentAliases: Record<AssignmentId, RegExp> = {
  "graph-traversal": /\b(?:graph traversal lab|graph lab|bfs lab|dfs lab)\b/,
  "heuristic-review":
    /\b(?:heuristic review memo|heuristic memo|heuristic review|design memo)\b/,
  "sampling-summary":
    /\b(?:sampling(?: methods)? worksheet|sampling methods)\b/,
};

// Only adjacent swaps or missing/repeated letters in a closed academic vocabulary.
// Course codes and preference or safety language stay literal.
const academicWords = new Set([
  "assignment",
  "calendar",
  "deadline",
  "deadlines",
  "design",
  "midterm",
  "notes",
  "practice",
  "statistics",
  "structures",
  "syllabus",
  "timetable",
  "traversal",
  "worksheet",
]);
const typoAliases = new Map<string, string | undefined>();
for (const word of academicWords) {
  for (let index = 0; index < word.length; index += 1) {
    const before = word.slice(0, index);
    const after = word.slice(index + 1);
    const letter = word[index];
    const variants = [before + after, before + letter + letter + after];
    if (after.length)
      variants.push(before + after[0] + letter + after.slice(1));
    for (const variant of variants) {
      if (academicWords.has(variant) || variant.length < 5) continue;
      if (!typoAliases.has(variant)) typoAliases.set(variant, word);
      else if (typoAliases.get(variant) !== word)
        typoAliases.set(variant, undefined);
    }
  }
}

const practiceTopic =
  /\b(?:graph (?:traversal|search(?:es)?)|(?:breadth|depth)[ -]first(?: search)?)\b/;
const deadlineQuestion =
  /\b(?:what|which|when)\b.{0,80}\b(?:due|overdue|deadlines?)\b/;
const assignmentAction =
  /\b(?:edit|finish|write|complete|work on|resume|continue|pick back up|pick up where|turn in|hand in|submit|polish|keep working)\b/;

const preferenceRules = [
  {
    key: "contrast",
    value: "high",
    pattern:
      /\b(?:high(?:er)?[ -]contrast|stronger contrast|increase (?:the )?contrast)\b/g,
  },
  {
    key: "contrast",
    value: "standard",
    pattern: /\b(?:standard contrast|normal contrast|low(?:er)? contrast)\b/g,
  },
  {
    key: "textScale",
    value: 1,
    pattern:
      /\b(?:normal text|standard text|default (?:text|font)(?: size)?|smaller (?:text|type|font))\b/g,
  },
  {
    key: "textScale",
    value: 1.25,
    pattern: /\b(?:larger|bigger|large) (?:text|type|font)\b/g,
  },
  {
    key: "textScale",
    value: 1.5,
    pattern: /\b(?:extra[- ]large|largest) (?:text|type|font)\b/g,
  },
  {
    key: "reducedMotion",
    value: true,
    pattern:
      /\b(?:reduced? motion|less motion|no (?:animations?|motion)|disable animations?|animations? off)\b/g,
  },
  {
    key: "reducedMotion",
    value: false,
    pattern:
      /\b(?:allow (?:animations?|motion)|enable animations?|animations? on|normal motion)\b/g,
  },
  {
    key: "focusMode",
    value: true,
    pattern:
      /\b(?:focus(?:ed)? mode|fewer panels|less clutter|simpler layout|distraction[- ]free)\b/g,
  },
  {
    key: "focusMode",
    value: false,
    pattern: /\b(?:full layout|show (?:every|all) panels|normal layout)\b/g,
  },
] as const;

const weekdays = [
  "sunday",
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
];
const relativeTimes = {
  today: "today",
  tonight: "tonight",
  tomorrow: "tomorrow",
  "day after tomorrow": "day-after-tomorrow",
  "next few days": "next-few-days",
  "this week": "this-week",
  "next week": "next-week",
} as const;
const explicitUrgency =
  /\b(?:urgent(?:ly)?|asap|right (?:now|away)|immediately|at once|cannot wait|can't wait|as soon as possible|overdue|past due|last[- ]minute)\b/;
const temporalPattern =
  /\b(?:day after tomorrow|next few days|this week|next week|today|tonight|tomorrow|(?:by |on |before |for |through |until |due |or )(?:sunday|monday|tuesday|wednesday|thursday|friday|saturday)|\d{4}-\d{2}-\d{2})\b/g;
const negation =
  /\b(?:not|no|never|don't|do not|without|skip|avoid|rather than|instead of)\b[^,]*$/;

function isNegated(text: string, index: number) {
  return negation.test(text.slice(0, index).replace(/\bnot only\b/g, ""));
}

function readTimes(clause: string): {
  times: TimeConstraint[];
  invalid: boolean;
} {
  const times: TimeConstraint[] = [];
  let invalid = false;
  for (const match of clause.matchAll(temporalPattern)) {
    if (isNegated(clause, match.index)) continue;
    const value = match[0];
    if (Object.hasOwn(relativeTimes, value)) {
      times.push({ kind: relativeTimes[value as keyof typeof relativeTimes] });
    } else if (/^\d/.test(value)) {
      const parsed = new Date(`${value}T00:00:00Z`);
      if (
        !Number.isFinite(parsed.getTime()) ||
        parsed.toISOString().slice(0, 10) !== value
      )
        invalid = true;
      else times.push({ kind: "date", date: value });
    } else {
      times.push({
        kind: "weekday",
        day: weekdays.indexOf(value.split(" ").at(-1) ?? ""),
      });
    }
  }
  return { times, invalid };
}

function timeKey(time: TimeConstraint) {
  return time.kind === "date"
    ? time.date
    : time.kind === "weekday"
      ? String(time.day)
      : time.kind;
}

function distinctTimes(times: TimeConstraint[]) {
  return [...new Map(times.map((time) => [timeKey(time), time])).values()];
}

function timeUrgency(time: TimeConstraint, now?: Date) {
  if (time.kind === "today" || time.kind === "tonight") return 0.8;
  if (time.kind === "tomorrow") return 0.65;
  if (time.kind === "day-after-tomorrow" || time.kind === "next-few-days")
    return 0.55;
  if (time.kind === "this-week") return 0.4;
  if (time.kind === "next-week") return 0.2;
  if (!now || !Number.isFinite(now.getTime())) return 0.35;
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const days =
    time.kind === "weekday"
      ? (time.day - now.getDay() + 7) % 7
      : time.kind === "date"
        ? (Date.parse(`${time.date}T00:00:00Z`) - today) / 86_400_000
        : 0;
  return days <= 0 ? 0.8 : days === 1 ? 0.65 : days <= 7 ? 0.4 : 0.2;
}

type Evidence = Omit<Goal, "weight"> & { strength: number };
const contextualVerb =
  /\b(?:open|show|go to|find|navigate|look (?:back )?at|study|revise|review|prepare|prep|brush up|read|check|plan|see|get ready|take|hand (?:[^ ]+ )*in|turn (?:[^ ]+ )*in|organize|practice|quiz me|test myself|jot down|track|list|(?:bring|pull) up|give me|tell me|let me try|run through|get a jump|(?:what|when) (?:comes|is|are))\b/;
const unsupportedAction =
  /\b(?:delete|erase|email|export|sync|share|send|forward|publish|cancel|drop|withdraw|enroll|register|book|(?<!in )order|buy|reschedule|(?:create|add) (?:a |an )?(?:new )?(?:notes?|courses?|assignments?|events?)|schedule (?:a |an )?(?:meeting|appointment)|(?:set|change|move|update) (?:my |the |an? )?(?:deadlines?|due dates?|calendar events?|exam dates?)|(?:upload|submit|hand in)\b.{0,55}\b(?:portal|lms|tutor|instructor)|(?:automatically|without (?:review|confirmation))\b.{0,28}\b(?:submit|hand in)|(?:submit|hand in)\b.{0,36}\b(?:automatically|without (?:review|confirmation)))\b/g;
const actionContinuation =
  /^(?:(?:i (?:should|need to|want to|will)|please|help me) )?(polish|finish|edit|review|study|revise|read)(?: (?:it|this))?$/;

export function interpretIntent(input: string, now?: Date): Intent {
  const result: Intent = {
    source: "rules",
    goals: [],
    urgency: 0,
    confidence: 0,
    preferences: {},
    needsClarification: false,
  };
  const clarify = (reason: Clarification): Intent => ({
    ...result,
    needsClarification: true,
    clarification: reason,
  });
  if (input.length > maxObjectiveLength) return clarify("too-long");
  const text = input
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/[–—]/g, "-")
    .replace(/[a-z]{5,}/g, (word) => typoAliases.get(word) ?? word)
    .trim();
  if (text.length > maxObjectiveLength) return clarify("too-long");
  if (!text) return clarify("empty");

  const evidence: Evidence[] = [];
  const negatives: Pick<Goal, "type" | "courseId">[] = [];
  const preferenceValues = new Map<
    keyof Preferences,
    Set<Preferences[keyof Preferences]>
  >();
  let unsupportedClauses = 0;
  let ambiguousTarget = false;
  let ambiguousTime = false;
  let modifierUrgency = 0;
  const modifierTimes: TimeConstraint[] = [];
  const clauses = text
    .split(
      /\s*[,;!?\n]+\s*|\.(?:\s+|$)|\s+(?:and then|and also|followed by|then|and|also|but|plus|while|as well as)\s+/,
    )
    .filter(Boolean);

  for (const [index, clause] of clauses.entries()) {
    if (
      [...clause.matchAll(unsupportedAction)].some(
        (match) => !isNegated(clause, match.index),
      )
    ) {
      unsupportedClauses += 1;
      continue;
    }
    const { times, invalid } = readTimes(clause);
    ambiguousTime ||=
      invalid || (distinctTimes(times).length > 1 && /\bor\b/.test(clause));
    const request = explicitUrgency.exec(clause);
    const requestedUrgency =
      request && !isNegated(clause, request.index) ? 1 : 0;
    let preferenceFound = false;
    for (const rule of preferenceRules) {
      for (const match of clause.matchAll(rule.pattern)) {
        const negative =
          isNegated(clause, match.index) ||
          /\b(?:disable|turn off) (?:the )?$/.test(
            clause.slice(0, match.index),
          );
        if (negative && rule.key === "textScale") continue;
        if (
          rule.key === "textScale" &&
          rule.value === 1.25 &&
          /extra[- ]$/.test(clause.slice(0, match.index))
        )
          continue;
        const values = preferenceValues.get(rule.key) ?? new Set();
        if (!negative) values.add(rule.value);
        else if (rule.key === "contrast")
          values.add(rule.value === "high" ? "standard" : "high");
        else values.add(!rule.value);
        preferenceValues.set(rule.key, values);
        preferenceFound = true;
      }
    }
    const matchingCourses = courses.filter(({ id }) => {
      const hit = courseAliases[id].exec(clause);
      return hit && !isNegated(clause, hit.index);
    });
    const target = assignmentSpecs.filter(({ id }) => {
      const hit = assignmentAliases[id].exec(clause);
      return hit && !isNegated(clause, hit.index);
    });
    const matchingGoals = new Set<GoalType>();
    const mentionedCourses = new Set([
      ...courses
        .filter(({ id }) => courseAliases[id].test(clause))
        .map(({ id }) => id),
      ...assignmentSpecs
        .filter(({ id }) => assignmentAliases[id].test(clause))
        .map(({ courseId }) => courseId),
    ]);
    let hasNegation = false;
    for (const type of goalTypes) {
      for (const match of clause.matchAll(rules[type])) {
        if (isNegated(clause, match.index)) {
          negatives.push({
            type,
            courseId:
              mentionedCourses.size === 1
                ? [...mentionedCourses][0]
                : undefined,
          });
          hasNegation = true;
        } else {
          matchingGoals.add(type);
        }
      }
    }
    if (
      matchingGoals.has("practice") &&
      /\bmock (?:test|exam)\b/.test(clause) &&
      !/\b(?:midterm|finals?|(?:for|my|the) exam)\b/.test(clause)
    )
      matchingGoals.delete("exam");
    if (
      matchingGoals.has("practice") &&
      /\b(?:study|prepare|prep|revise|review|get ready) for\b.{0,45}\bquiz\b/.test(
        clause,
      ) &&
      !/\b(?:practice|mock|self[- ]?check)\b/.test(clause)
    ) {
      matchingGoals.delete("practice");
      matchingGoals.add("exam");
    }
    if (target.length > 0) matchingGoals.add("assignment");
    const asksDeadline =
      deadlineQuestion.test(clause) && !isNegated(clause, clause.length);
    if (asksDeadline) {
      matchingGoals.add("deadlines");
      if (!assignmentAction.test(clause)) matchingGoals.delete("assignment");
    }
    if (
      matchingGoals.has("overview") &&
      /\b(?:overview|big picture|at a glance)\b/.test(clause) &&
      !assignmentAction.test(clause) &&
      /\b(?:for|of)\s+(?:my |the )?(?:coursework|assignments?)\b/.test(clause)
    )
      matchingGoals.delete("assignment");
    if (
      matchingGoals.has("notes") &&
      /\b(?:notes? (?:from|for|on) (?:my |the )?(?:class|course)|(?:class|course|lecture) notes?)\b/.test(
        clause,
      )
    )
      matchingGoals.delete("course");
    if (
      matchingGoals.has("planning") &&
      /\bwhen (?:are|is) my (?:classes|class)\b/.test(clause)
    )
      matchingGoals.delete("course");
    const revision = /\b(?:revise|revision|study for|brush up|prep for)\b/.exec(
      clause,
    );
    const actionCue =
      contextualVerb.test(clause) || assignmentAction.test(clause);
    if (!matchingGoals.size && matchingCourses.length) {
      if (revision && !isNegated(clause, revision.index))
        matchingGoals.add("exam");
      else if (!isNegated(clause, clause.length) && actionCue)
        matchingGoals.add("course");
    }
    if (!matchingGoals.size) {
      if (times.length) modifierTimes.push(...times);
      modifierUrgency = Math.max(modifierUrgency, requestedUrgency);
      const action = actionContinuation.exec(clause.trim())?.[1];
      const previous = evidence.at(-1);
      const studyContinuation =
        action &&
        /^(?:study|revise|review)$/.test(action) &&
        previous?.type === "exam" &&
        previous.courseId;
      if (studyContinuation && previous) previous.strength = 0.9;
      const next = clauses[index + 1];
      const editingContinuation =
        action &&
        /^(?:polish|finish|edit)$/.test(action) &&
        next &&
        assignmentAction.test(next);
      if (
        !preferenceFound &&
        !hasNegation &&
        !times.length &&
        !request &&
        !studyContinuation &&
        !editingContinuation &&
        !/^(?:please|thanks|thank you)$/.test(clause.trim())
      )
        unsupportedClauses += 1;
      continue;
    }
    const courseIds = new Set(matchingCourses.map(({ id }) => id));
    for (const { courseId } of target) courseIds.add(courseId);
    if (
      matchingGoals.has("practice") &&
      !courseIds.size &&
      practiceTopic.test(clause)
    )
      courseIds.add("data-structures");
    ambiguousTarget ||= target.length > 1 || courseIds.size > 1;
    const courseId = courseIds.size === 1 ? [...courseIds][0] : undefined;
    const kind = /\b(worksheet|lab|memo)\b/.exec(clause)?.[1];
    const matchingKind =
      kind &&
      courseId &&
      assignmentSpecs.filter(
        (item) =>
          item.courseId === courseId &&
          item.title.toLowerCase().endsWith(` ${kind}`),
      );
    for (const type of matchingGoals) {
      const assignmentId =
        type === "assignment"
          ? (target[0]?.id ??
            (matchingKind && matchingKind.length === 1
              ? matchingKind[0].id
              : undefined))
          : undefined;
      const strength =
        actionCue ||
        revision ||
        assignmentId ||
        times.length ||
        asksDeadline ||
        (requestedUrgency && courseId) ||
        (type === "exam" &&
          courseId &&
          /\b(?:prep|coming up|getting close)\b/.test(clause)) ||
        (type === "planning" &&
          /\bput (?:my |the )?(?:school )?week in order\b/.test(clause)) ||
        (type === "overview" && /\b(?:big picture|at a glance)\b/.test(clause))
          ? 0.9
          : matchingGoals.size === 1 && clause.trim().split(/\s+/).length <= 2
            ? 0.68
            : 0.5;
      const namedCourseWithAnotherGoal =
        type === "course" &&
        matchingGoals.size > 1 &&
        !/\b(?:open|show|navigate|switch|find)\b/.test(clause);
      if (namedCourseWithAnotherGoal) continue;
      evidence.push({
        type,
        courseId,
        assignmentId,
        times: distinctTimes(times),
        strength,
        urgency: requestedUrgency,
      });
    }
  }

  result.preferences = Object.fromEntries(
    [...preferenceValues]
      .filter(([, values]) => values.size === 1)
      .map(([key, values]) => [key, [...values][0]]),
  );
  const namedCourses = new Set(
    evidence.flatMap(({ courseId }) => (courseId ? [courseId] : [])),
  );
  result.courseId = namedCourses.size === 1 ? [...namedCourses][0] : undefined;
  const groups = new Map<string, Evidence>();
  for (const item of evidence) {
    const linkedExamCourse =
      item.type === "practice" &&
      evidence.some(
        (other) => other.type === "exam" && other.courseId === result.courseId,
      )
        ? result.courseId
        : undefined;
    const courseId = item.courseId ?? linkedExamCourse;
    const key = [item.type, courseId, item.assignmentId].join(":");
    const previous = groups.get(key);
    groups.set(key, {
      ...item,
      courseId,
      times: distinctTimes([
        ...(previous?.times ?? []),
        ...item.times,
        ...modifierTimes,
      ]),
      strength: Math.max(previous?.strength ?? 0, item.strength),
      urgency: Math.max(previous?.urgency ?? 0, item.urgency, modifierUrgency),
    });
  }
  if (!groups.size && preferenceValues.size)
    groups.set("overview", {
      type: "overview",
      times: modifierTimes,
      strength: 0.85,
      urgency: modifierUrgency,
    });
  const items = [...groups.values()];
  const total = items.reduce((sum, { strength }) => sum + strength, 0);
  result.goals = items.map(({ strength, ...goal }) => ({
    ...goal,
    weight: strength / total,
    urgency: Math.max(
      goal.urgency,
      ...goal.times.map((time) => timeUrgency(time, now)),
    ),
  }));
  result.confidence = items.length
    ? Math.min(...items.map(({ strength }) => strength))
    : 0;
  result.urgency = Math.max(
    modifierUrgency,
    ...result.goals.map(({ urgency }) => urgency),
  );
  if (
    [...preferenceValues.values()].some((values) => values.size > 1) ||
    items.some((goal) =>
      negatives.some(
        (negative) =>
          goal.type === negative.type &&
          (!goal.courseId ||
            !negative.courseId ||
            goal.courseId === negative.courseId),
      ),
    )
  )
    return clarify("contradictory");
  if (ambiguousTarget) return clarify("ambiguous-target");
  if (ambiguousTime) return clarify("ambiguous-time");
  if (!items.length) return clarify("unsupported");
  if (/\bor\b/.test(text)) return clarify("ambiguous-target");
  if (
    items.some(
      ({ type, courseId }) =>
        type === "practice" && courseId && courseId !== "data-structures",
    )
  )
    return clarify("unavailable-practice");
  if (unsupportedClauses) return clarify("partial");
  if (result.confidence < minimumConfidence) return clarify("low-confidence");
  return result;
}

export function intentAssignment(intent: Intent): AssignmentId | undefined {
  const candidates = new Set<AssignmentId>();
  for (const goal of intent.goals) {
    if (goal.type !== "assignment") continue;
    if (goal.assignmentId) candidates.add(goal.assignmentId);
    else if (goal.courseId) {
      const courseAssignments = assignmentSpecs.filter(
        ({ courseId }) => courseId === goal.courseId,
      );
      if (courseAssignments.length === 1)
        candidates.add(courseAssignments[0].id);
    }
  }
  return candidates.size === 1 ? [...candidates][0] : undefined;
}
