export const courses = [
  {
    id: "data-structures",
    code: "CS 204",
    title: "Data Structures",
    instructor: "Dr. Meera Rao",
    resources: [
      {
        title: "Tracing graph searches",
        text: "Draw the queue for breadth-first search and a stack for depth-first search. Mark nodes as visited when they enter the frontier. Trace both searches from A on a five-node graph and compare the order.",
      },
    ],
  },
  {
    id: "interaction-design",
    code: "DES 210",
    title: "Interaction Design",
    instructor: "Prof. Nina Shah",
    resources: [
      {
        title: "Heuristic review field guide",
        text: "Record the task, the step that caused friction, and the relevant heuristic. Describe what you observed before suggesting a fix. Rate severity using frequency, impact, and persistence.",
      },
    ],
  },
  {
    id: "applied-statistics",
    code: "STA 201",
    title: "Applied Statistics",
    instructor: "Dr. Omar Patel",
    resources: [
      {
        title: "Confidence interval study sheet",
        text: "Start with the estimate and its standard error. Check independence and the shape of the sampling distribution. Explain the interval using repeated samples and the method's long-run coverage.",
      },
    ],
  },
] as const;

export type CourseId = (typeof courses)[number]["id"];

export const assignmentSpecs = [
  {
    id: "graph-traversal",
    courseId: "data-structures",
    title: "Graph traversal lab",
    day: 1,
    description:
      "Compare breadth-first and depth-first search on the same campus walking map. Use the library as your starting vertex.",
    requirements: [
      "Show the visit order for each search.",
      "Explain how you tracked visited vertices.",
      "Describe one case where breadth-first search is the better choice.",
    ],
  },
  {
    id: "heuristic-review",
    courseId: "interaction-design",
    title: "Heuristic review memo",
    day: 3,
    description:
      "Review the process of finding and renewing a book in a library catalogue. Use a synthetic example for any account details.",
    requirements: [
      "Describe one task and the route you followed.",
      "Document three usability findings and their severity.",
      "Propose a specific change for the highest-severity finding.",
    ],
  },
  {
    id: "sampling-summary",
    courseId: "applied-statistics",
    title: "Sampling methods worksheet",
    day: -2,
    description:
      "Design a survey to estimate weekly study hours among students in three year groups.",
    requirements: [
      "Define the population and a practical sampling frame.",
      "Compare stratified and simple random sampling.",
      "Name one source of bias and how you would reduce it.",
    ],
  },
] as const satisfies readonly {
  id: string;
  courseId: CourseId;
  title: string;
  day: number;
  description: string;
  requirements: readonly string[];
}[];

export type AssignmentId = (typeof assignmentSpecs)[number]["id"];
export const assignmentIds = assignmentSpecs.map(({ id }) => id);

export const notes = [
  {
    id: "graph-lab",
    courseId: "data-structures",
    title: "Graph lab outline",
    body: "Start with the library vertex. Use alphabetical neighbor order for both traces so the comparison is reproducible.",
  },
  {
    id: "studio-review",
    courseId: "interaction-design",
    title: "Studio critique notes",
    body: "Keep the task focused on renewing a book. Ask what the status labels mean before proposing changes.",
  },
  {
    id: "sampling",
    courseId: "applied-statistics",
    title: "Sampling lecture",
    body: "A sampling frame should cover the target population without listing any participant more than once.",
  },
  {
    id: "complexity",
    courseId: "data-structures",
    title: "Complexity reference",
    body: "For an adjacency list, both breadth-first and depth-first traversal visit vertices and inspect edges in O(V + E) time.",
  },
] as const satisfies readonly {
  id: string;
  courseId: CourseId;
  title: string;
  body: string;
}[];

export type NoteId = (typeof notes)[number]["id"];
export const noteIds = notes.map(({ id }) => id);

export const questions = [
  {
    id: "shortest-path",
    prompt:
      "Which traversal finds the fewest edges from a source in an unweighted graph?",
    choices: [
      "Depth-first search",
      "Breadth-first search",
      "Either search always does",
    ],
    correct: 1,
    explanation:
      "Breadth-first search visits all vertices at one distance before moving to the next.",
  },
  {
    id: "frontier",
    prompt: "What data structure holds the frontier in breadth-first search?",
    choices: [
      "A first-in, first-out queue",
      "A last-in, first-out stack",
      "A sorted array of distances",
    ],
    correct: 0,
    explanation:
      "A queue processes discovered vertices in the order they entered the frontier.",
  },
  {
    id: "repeat-visits",
    prompt:
      "When should a vertex be marked discovered to avoid duplicate entries in the breadth-first queue?",
    choices: [
      "When the search ends",
      "When it is dequeued",
      "When it is enqueued",
    ],
    correct: 2,
    explanation:
      "Marking on enqueue prevents two neighbors from adding the same vertex.",
  },
] as const;

export type QuestionId = (typeof questions)[number]["id"];

export function dateAt(anchor: Date, day: number, hours = 0, minutes = 0) {
  const date = new Date(anchor);
  date.setDate(date.getDate() + day);
  date.setHours(hours, minutes, 0, 0);
  return date;
}

export function createFixture(anchor: Date) {
  const assignments = assignmentSpecs.map((item) => ({
    ...item,
    dueAt: dateAt(anchor, item.day, 23, 59),
  }));

  const events = [
    {
      id: "structure-tutorial",
      courseId: "data-structures",
      title: "Data Structures tutorial",
      kind: "Class",
      date: dateAt(anchor, 0, 10, 30),
      place: "Room B204",
    },
    {
      id: "studio-critique",
      courseId: "interaction-design",
      title: "Studio critique",
      kind: "Class",
      date: dateAt(anchor, 0, 14),
      place: "Design studio 2",
    },
    {
      id: "statistics-review",
      courseId: "applied-statistics",
      title: "Statistics review session",
      kind: "Study session",
      date: dateAt(anchor, 2, 11),
      place: "Library seminar room",
    },
    {
      id: "data-structures-exam",
      courseId: "data-structures",
      title: "Data Structures midterm",
      kind: "Exam",
      date: dateAt(anchor, 5, 9, 30),
      place: "Hall A",
    },
    {
      id: "statistics-exam",
      courseId: "applied-statistics",
      title: "Applied Statistics quiz",
      kind: "Exam",
      date: dateAt(anchor, 8, 13),
      place: "Room C102",
    },
  ] as const;

  return { assignments, events };
}

export type Assignment = ReturnType<
  typeof createFixture
>["assignments"][number];
export type Fixture = ReturnType<typeof createFixture>;

export function getCourse(id: CourseId) {
  const course = courses.find((item) => item.id === id);
  if (!course) throw new Error("Unknown fixture course");
  return course;
}
