import type {LoadedScene, ScenePlate, SceneSummary} from '$lib/types/scene';

export function plate(number: number, name = ''): ScenePlate {
  return {
    number,
    name,
    origin: [(number - 1) * 216, 0],
    items: [number - 1],
    thumbnail: null,
    bounds: {
      min: [(number - 1) * 216 + 80, 80, 0],
      max: [(number - 1) * 216 + 100, 100, 20],
    },
  };
}

export function summary(plateCount = 2): SceneSummary {
  const plates = Array.from({length: plateCount}, (_, index) =>
    plate(index + 1)
  );
  return {
    application: 'BambuStudio-02.07.01.62',
    title: 'Holder',
    bed: {minX: 0, minY: 0, width: 180, depth: 180},
    thumbnail: null,
    plates,
    items: plates.map((entry) => ({
      name: `Part ${entry.number}`,
      plate: entry.number,
      printable: true,
      bounds: entry.bounds,
    })),
    parts: plates.map((entry, index) => ({
      name: `Part ${entry.number}`,
      item: index,
      plate: entry.number,
      colour: '#8e9089',
      vertexOffset: index * 3,
      vertexCount: 3,
      indexOffset: index * 3,
      indexCount: 3,
      bounds: entry.bounds,
    })),
  };
}

export function scene(
  plateCount = 2,
  path = '/prints/holder.3mf'
): LoadedScene {
  return {
    path,
    summary: summary(plateCount),
    positions: new Float32Array(plateCount * 9),
    indices: new Uint32Array(plateCount * 3),
  };
}

export function packScene(
  value: SceneSummary,
  positions: number[],
  indices: number[]
) {
  const json = new TextEncoder().encode(JSON.stringify(value));
  const summarySize = Math.ceil(json.length / 4) * 4;
  const buffer = new ArrayBuffer(
    16 + summarySize + positions.length * 4 + indices.length * 4
  );
  const view = new DataView(buffer);
  view.setUint32(0, json.length, true);
  view.setUint32(4, positions.length, true);
  view.setUint32(8, indices.length, true);
  new Uint8Array(buffer, 16, json.length).set(json);
  positions.forEach((value, index) =>
    view.setFloat32(16 + summarySize + index * 4, value, true)
  );
  indices.forEach((value, index) =>
    view.setUint32(
      16 + summarySize + positions.length * 4 + index * 4,
      value,
      true
    )
  );
  return buffer;
}
