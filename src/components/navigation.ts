import { useSyncExternalStore } from "react";
import { assignmentIds, courses } from "../data/fixtures.ts";
import type { AssignmentId, CourseId } from "../data/fixtures.ts";

import { modules, type ModuleId } from "../data/workspaceIds.ts";

export { modules };

export function moduleHref(module: ModuleId, item?: string) {
  return item ? `#${module}/${item}` : `#${module}`;
}

type Route = {
  module: ModuleId;
  assignmentId?: AssignmentId;
  courseId?: CourseId;
};

export function parseRoute(hash: string): Route | null {
  const [section, item, ...extra] = hash.slice(1).split("/");
  if (!section && item === undefined) return { module: "overview" };
  const module = modules.find(({ id }) => id === section)?.id;
  if (!module || extra.length > 0) return null;
  if (item === undefined) return { module };
  if (module === "assignments") {
    const assignmentId = assignmentIds.find((id) => id === item);
    return assignmentId ? { module, assignmentId } : null;
  }
  if (module === "courses") {
    const courseId = courses.find(({ id }) => id === item)?.id;
    return courseId ? { module, courseId } : null;
  }
  return null;
}

function subscribe(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}

export function useLocation() {
  return useSyncExternalStore(subscribe, () => window.location.hash);
}
