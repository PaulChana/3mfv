import {invoke} from '@tauri-apps/api/core';
import type {LoadedScene, SceneSummary} from '$lib/types/scene';

const headerSize = 16;

export function decodeScene(path: string, buffer: ArrayBuffer): LoadedScene {
  const header = new DataView(buffer, 0, headerSize);
  const summaryLength = header.getUint32(0, true);
  const positionCount = header.getUint32(4, true);
  const indexCount = header.getUint32(8, true);
  const summaryBytes = new Uint8Array(buffer, headerSize, summaryLength);
  const summary = JSON.parse(
    new TextDecoder().decode(summaryBytes)
  ) as SceneSummary;
  const positionsStart = headerSize + Math.ceil(summaryLength / 4) * 4;
  const indicesStart = positionsStart + positionCount * 4;
  return {
    path,
    summary,
    positions: new Float32Array(buffer, positionsStart, positionCount),
    indices: new Uint32Array(buffer, indicesStart, indexCount),
  };
}

export async function loadScene(path: string): Promise<LoadedScene> {
  const buffer = await invoke<ArrayBuffer>('load_model', {path});
  return decodeScene(path, buffer);
}

export function triangleCount(scene: LoadedScene): number {
  return scene.indices.length / 3;
}
