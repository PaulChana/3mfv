import type {
  Bed,
  Bounds,
  LoadedScene,
  PlateSelection,
  ScenePlate,
  Vector3,
  ViewDirection,
} from '$lib/types/scene';

export interface Area {
  minX: number;
  minY: number;
  width: number;
  depth: number;
}

const gridStep = 10;
const looseMargin = 10;

export function directionVector(direction: ViewDirection): Vector3 {
  switch (direction) {
    case 'top':
      return [0, -0.0001, 1];
    case 'front':
      return [0, -1, 0];
    case 'right':
      return [1, 0, 0];
    default:
      return [0.55, -1, 0.85];
  }
}

export function unionBounds(bounds: (Bounds | null)[]): Bounds | null {
  let result: Bounds | null = null;
  for (const entry of bounds) {
    if (!entry) continue;
    if (!result) {
      result = {min: [...entry.min], max: [...entry.max]};
      continue;
    }
    for (let axis = 0; axis < 3; axis++) {
      result.min[axis] = Math.min(result.min[axis], entry.min[axis]);
      result.max[axis] = Math.max(result.max[axis], entry.max[axis]);
    }
  }
  return result;
}

export function visiblePlates(
  scene: LoadedScene,
  selection: PlateSelection
): ScenePlate[] {
  const plates = scene.summary.plates;
  if (selection === 'all') return plates;
  const match = plates.find((plate) => plate.number === selection);
  return match ? [match] : plates.slice(0, 1);
}

export function plateBedArea(plate: ScenePlate, bed: Bed | null): Area | null {
  if (bed) {
    return {
      minX: plate.origin[0] + bed.minX,
      minY: plate.origin[1] + bed.minY,
      width: bed.width,
      depth: bed.depth,
    };
  }
  if (!plate.bounds) return null;
  const minX =
    Math.floor((plate.bounds.min[0] - looseMargin) / gridStep) * gridStep;
  const minY =
    Math.floor((plate.bounds.min[1] - looseMargin) / gridStep) * gridStep;
  const maxX =
    Math.ceil((plate.bounds.max[0] + looseMargin) / gridStep) * gridStep;
  const maxY =
    Math.ceil((plate.bounds.max[1] + looseMargin) / gridStep) * gridStep;
  return {minX, minY, width: maxX - minX, depth: maxY - minY};
}

export function framingBounds(
  scene: LoadedScene,
  selection: PlateSelection
): Bounds | null {
  const plates = visiblePlates(scene, selection);
  const objects = unionBounds(plates.map((plate) => plate.bounds));
  const beds = unionBounds(
    plates
      .map((plate) => plateBedArea(plate, scene.summary.bed))
      .filter((area): area is Area => area !== null)
      .map((area) => ({
        min: [area.minX, area.minY, 0],
        max: [area.minX + area.width, area.minY + area.depth, 0],
      }))
  );
  if (!objects) return beds;
  return selection === 'all' ? unionBounds([objects, beds]) : objects;
}

export function fitDistance(
  radius: number,
  verticalFovDegrees: number,
  aspect: number
): number {
  const vertical = (verticalFovDegrees * Math.PI) / 180;
  const horizontal = 2 * Math.atan(Math.tan(vertical / 2) * aspect);
  const limiting = Math.min(vertical, horizontal);
  return (radius / Math.sin(limiting / 2)) * 1.05;
}
