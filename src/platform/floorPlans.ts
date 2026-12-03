import { apiRequest } from "./api";
import { fetchWorkingCopy, saveWorkingCopy } from "./workingCopies";
import type { PlaceableType } from "./maps";
import type { ResourceStatus } from "./places";
import type { ResourceReference } from "./references";

export interface FloorPlanPosition {
  resourceType: PlaceableType;
  resourceId: string;
  /** Normalized from 0 (left, top) to 1 (right, bottom). */
  x: number;
  y: number;
  rotation: number | null;
}

/** A Floor Plan (iGuide spec 03, section 8). */
export interface FloorPlan {
  id: string;
  projectId: string;
  status: ResourceStatus;
  internalName: string;
  /** The indoor Place whose page shows the plan. */
  placeId: string | null;
  assetId: string;
  width: number | null;
  height: number | null;
  coordinateSystem: "NORMALIZED";
  sortOrder: number;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
  version: number;
  hasWorkingCopy: boolean;
  workingCopyUpdatedAt: string | null;
  positions: FloorPlanPosition[];
}

/** The editable state of a plan, as the editor sends it. */
export interface UpdateFloorPlanInput {
  version: number;
  internalName: string;
  assetId: string;
  placeId: string | null;
  positions: FloorPlanPosition[];
}

const base = (projectId: string) => `/projects/${encodeURIComponent(projectId)}/floor-plans`;

/*
 * Stopgap until the generated client (PLAN.md C0b, C3). The iGuide backend (D-018) pages its lists,
 * serves positions as a child collection (`.../floor-plans/{id}/positions`), and has no connections
 * between floor plans (removed by spec `03` section 8 on 2026-10-01; floors switch by `sortOrder`).
 */

type FloorPlanResponse = Omit<FloorPlan, "positions">;

interface PositionResponse extends FloorPlanPosition {
  id: string;
}

interface Page<T> {
  content: T[];
  totalPages: number;
}

const positionsPath = (projectId: string, planId: string) => `${base(projectId)}/${encodeURIComponent(planId)}/positions`;

async function toFloorPlan(projectId: string, plan: FloorPlanResponse, signal?: AbortSignal): Promise<FloorPlan> {
  return withPositions(plan, await apiRequest<PositionResponse[]>(positionsPath(projectId, plan.id), { signal }));
}

function withPositions(plan: FloorPlanResponse, positions: PositionResponse[]): FloorPlan {
  return {
    ...plan,
    positions: positions.map(({ resourceType, resourceId, x, y, rotation }) => ({ resourceType, resourceId, x, y, rotation })),
  };
}

export async function listFloorPlans(projectId: string, signal?: AbortSignal): Promise<FloorPlan[]> {
  const plans: FloorPlanResponse[] = [];
  for (let page = 0; ; page++) {
    const result = await apiRequest<Page<FloorPlanResponse>>(`${base(projectId)}?size=200&page=${page}`, { signal });
    plans.push(...result.content);
    if (page + 1 >= result.totalPages) break;
  }
  return Promise.all(plans.map((plan) => toFloorPlan(projectId, plan, signal)));
}

export async function fetchFloorPlan(projectId: string, planId: string): Promise<FloorPlan> {
  return toFloorPlan(projectId, await apiRequest<FloorPlanResponse>(`${base(projectId)}/${encodeURIComponent(planId)}`));
}

export async function createFloorPlan(
  projectId: string,
  input: { internalName: string; assetId: string; placeId: string | null },
): Promise<FloorPlan> {
  return toFloorPlan(projectId, await apiRequest<FloorPlanResponse>(base(projectId), { method: "POST", body: input }));
}

/**
 * Saves the plan, then brings its positions in line with `input.positions`.
 */
export async function updateFloorPlan(
  projectId: string,
  planId: string,
  input: UpdateFloorPlanInput,
): Promise<FloorPlan> {
  const { positions, ...rest } = input;
  const plan = await apiRequest<FloorPlanResponse>(`${base(projectId)}/${encodeURIComponent(planId)}`, { method: "PUT", body: rest });
  const path = positionsPath(projectId, planId);
  const current = await apiRequest<PositionResponse[]>(path);
  const key = (p: { resourceType: string; resourceId: string }) => `${p.resourceType}:${p.resourceId}`;
  const wanted = new Map(positions.map((p) => [key(p), p]));
  const existing = new Map(current.map((p) => [key(p), p]));
  for (const p of current.filter((p) => !wanted.has(key(p)))) {
    await apiRequest(`${path}/${encodeURIComponent(p.id)}`, { method: "DELETE" });
  }
  for (const p of positions) {
    const before = existing.get(key(p));
    if (!before) {
      await apiRequest(path, { method: "POST", body: p });
    } else if (before.x !== p.x || before.y !== p.y || before.rotation !== p.rotation) {
      await apiRequest(`${path}/${encodeURIComponent(before.id)}`, { method: "PUT", body: { x: p.x, y: p.y, rotation: p.rotation } });
    }
  }
  return toFloorPlan(projectId, plan);
}

/**
 * The working-copy payload of an ACTIVE plan (backend D-027): the plan body without `version` and its positions
 * as one list. The backend keeps an existing position of the same target, so no position ids are needed.
 */
export function floorPlanWorkingCopyPayload(input: Omit<UpdateFloorPlanInput, "version">): Record<string, unknown> {
  const { positions, ...rest } = input;
  return {
    ...rest,
    positions: positions.map(({ resourceType, resourceId, x, y, rotation }) => ({ resourceType, resourceId, x, y, rotation })),
  };
}

/** A plan as the backend renders a working copy or an apply: the plan with its positions embedded. */
export const floorPlanFromResponse = (raw: unknown): FloorPlan => {
  const { positions, ...plan } = raw as FloorPlanResponse & { positions: PositionResponse[] };
  return withPositions(plan, positions ?? []);
};

export async function changeFloorPlanStatus(
  projectId: string,
  planId: string,
  targetStatus: ResourceStatus,
  version: number,
): Promise<FloorPlan> {
  return toFloorPlan(
    projectId,
    await apiRequest<FloorPlanResponse>(`${base(projectId)}/${encodeURIComponent(planId)}/status`, {
      method: "POST",
      body: { targetStatus, version },
    }),
  );
}

export const fetchFloorPlanReferences = (projectId: string, planId: string) =>
  apiRequest<ResourceReference[]>(`${base(projectId)}/${encodeURIComponent(planId)}/references`);

const onlyPosition = ({ resourceType, resourceId, x, y, rotation }: FloorPlanPosition): FloorPlanPosition => ({
  resourceType,
  resourceId,
  x: Number(x),
  y: Number(y),
  rotation: rotation === null || rotation === undefined ? null : Number(rotation),
});

/**
 * The positions as authors see them now (D-104): an ACTIVE plan's pending copy when it has one, else its rows. The
 * position reads of the backend return the rows only.
 */
export async function currentPositions(projectId: string, plan: FloorPlan): Promise<FloorPlanPosition[]> {
  if (plan.status !== "ACTIVE" || !plan.hasWorkingCopy) return plan.positions;
  const copy = await fetchWorkingCopy(projectId, "floor-plans", plan.id);
  const positions = (copy.payload.positions ?? []) as FloorPlanPosition[];
  return positions.map(onlyPosition);
}

/**
 * Puts one Resource at a spot on a plan, moves it there, or (spot null) takes it off, outside the plan editor: from
 * the point of interest's Placement card (D-104). A DRAFT plan is written through its position rows; an ACTIVE plan
 * gets the change in its working copy, which visitors see once the plan's pending changes are applied.
 */
export async function setPlanSpot(
  projectId: string,
  plan: FloorPlan,
  target: { resourceType: FloorPlanPosition["resourceType"]; resourceId: string },
  spot: { x: number; y: number } | null,
): Promise<void> {
  const same = (p: { resourceType: string; resourceId: string }) =>
    p.resourceType === target.resourceType && p.resourceId === target.resourceId;
  if (plan.status !== "ACTIVE") {
    const path = positionsPath(projectId, plan.id);
    const existing = (await apiRequest<PositionResponse[]>(path)).find(same);
    if (!spot) {
      if (existing) await apiRequest(`${path}/${encodeURIComponent(existing.id)}`, { method: "DELETE" });
    } else if (existing) {
      await apiRequest(`${path}/${encodeURIComponent(existing.id)}`, { method: "PUT", body: { x: spot.x, y: spot.y, rotation: existing.rotation } });
    } else {
      await apiRequest(path, { method: "POST", body: { ...target, x: spot.x, y: spot.y, rotation: null } });
    }
    return;
  }
  const copy = plan.hasWorkingCopy ? await fetchWorkingCopy(projectId, "floor-plans", plan.id) : null;
  const payload = copy
    ? { ...copy.payload }
    : floorPlanWorkingCopyPayload({ internalName: plan.internalName, assetId: plan.assetId, placeId: plan.placeId, positions: plan.positions });
  const positions = ((payload.positions ?? []) as FloorPlanPosition[]).map(onlyPosition);
  const before = positions.find(same);
  const rest = positions.filter((p) => !same(p));
  payload.positions = spot ? [...rest, { ...target, x: spot.x, y: spot.y, rotation: before?.rotation ?? null }] : rest;
  await saveWorkingCopy(projectId, "floor-plans", plan.id, {
    baseVersion: copy ? copy.baseVersion : plan.version,
    workingCopyVersion: copy ? copy.version : null,
    payload,
  });
}
