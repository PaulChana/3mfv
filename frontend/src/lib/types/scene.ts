export type Vector3 = [number, number, number];

export interface Bounds {
  min: Vector3;
  max: Vector3;
}

export interface Bed {
  minX: number;
  minY: number;
  width: number;
  depth: number;
}

export interface ScenePlate {
  number: number;
  name: string;
  origin: [number, number];
  items: number[];
  thumbnail: string | null;
  bounds: Bounds | null;
}

export interface SceneItem {
  name: string;
  plate: number;
  printable: boolean;
  bounds: Bounds | null;
}

export interface ScenePart {
  name: string;
  item: number;
  plate: number;
  colour: string;
  vertexOffset: number;
  vertexCount: number;
  indexOffset: number;
  indexCount: number;
  bounds: Bounds | null;
}

export interface SceneSummary {
  application: string;
  title: string;
  bed: Bed | null;
  thumbnail: string | null;
  plates: ScenePlate[];
  items: SceneItem[];
  parts: ScenePart[];
}

export interface LoadedScene {
  path: string;
  summary: SceneSummary;
  positions: Float32Array;
  indices: Uint32Array;
}

export type PlateSelection = number | 'all';

export type ViewDirection = 'iso' | 'top' | 'front' | 'right';
