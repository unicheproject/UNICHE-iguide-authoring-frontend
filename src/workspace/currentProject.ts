import { inject, provide, type InjectionKey, type Ref } from "vue";
import type { Project } from "@/platform/catalogue";

/**
 * The Project the workspace has open, after the backend's Catalogue access check succeeded. Pages
 * inside the workspace read it instead of fetching the Project again.
 */
const key: InjectionKey<Readonly<Ref<Project>>> = Symbol("currentProject");

export function provideCurrentProject(project: Readonly<Ref<Project>>): void {
  provide(key, project);
}

const updateKey: InjectionKey<(project: Project) => void> = Symbol("updateCurrentProject");

/** How a page replaces the open Project after changing it, such as a rename, so the whole workspace shows it. */
export function provideProjectUpdate(update: (project: Project) => void): void {
  provide(updateKey, update);
}

export function useProjectUpdate(): (project: Project) => void {
  const update = inject(updateKey);
  if (!update) throw new Error("useProjectUpdate() called outside the Project workspace");
  return update;
}

export function useCurrentProject(): Readonly<Ref<Project>> {
  const project = inject(key);
  if (!project) {
    throw new Error("useCurrentProject() called outside the Project workspace");
  }
  return project;
}
