import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import type {
  LoadedScene,
  PlateSelection,
  ViewDirection,
} from '$lib/types/scene';
import {
  directionVector,
  fitDistance,
  framingBounds,
  plateBedArea,
  visiblePlates,
  type Area,
} from './framing';

export interface ViewerColours {
  background: string;
  bed: string;
  grid: string;
  gridMajor: string;
  outline: string;
}

const fieldOfView = 35;
const minorStep = 10;
const majorStep = 50;

function gridGeometry(area: Area, step: number): THREE.BufferGeometry {
  const points: number[] = [];
  const maxX = area.minX + area.width;
  const maxY = area.minY + area.depth;
  for (let x = Math.ceil(area.minX / step) * step; x <= maxX; x += step) {
    points.push(x, area.minY, 0, x, maxY, 0);
  }
  for (let y = Math.ceil(area.minY / step) * step; y <= maxY; y += step) {
    points.push(area.minX, y, 0, maxX, y, 0);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(points, 3)
  );
  return geometry;
}

function outlineGeometry(area: Area): THREE.BufferGeometry {
  const maxX = area.minX + area.width;
  const maxY = area.minY + area.depth;
  const points = [
    area.minX,
    area.minY,
    0,
    maxX,
    area.minY,
    0,
    maxX,
    area.minY,
    0,
    maxX,
    maxY,
    0,
    maxX,
    maxY,
    0,
    area.minX,
    maxY,
    0,
    area.minX,
    maxY,
    0,
    area.minX,
    area.minY,
    0,
  ];
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(points, 3)
  );
  return geometry;
}

export class SceneView {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(
    fieldOfView,
    1,
    1,
    10000
  );
  private readonly controls: OrbitControls;
  private readonly models = new THREE.Group();
  private readonly beds = new THREE.Group();
  private readonly plateGroups = new Map<number, THREE.Group>();
  private readonly bedGroups = new Map<number, THREE.Group>();
  private readonly materials = {
    bed: new THREE.MeshBasicMaterial({side: THREE.FrontSide}),
    bedUnderside: new THREE.MeshBasicMaterial({
      side: THREE.BackSide,
      transparent: true,
      opacity: 0.3,
      depthWrite: false,
    }),
    grid: new THREE.LineBasicMaterial({transparent: true, opacity: 0.5}),
    gridMajor: new THREE.LineBasicMaterial({transparent: true, opacity: 0.8}),
    outline: new THREE.LineBasicMaterial(),
  };
  private loaded: LoadedScene | null = null;
  private plate: PlateSelection = 1;
  private bedVisible = true;
  private frame = 0;
  private readonly resizeObserver: ResizeObserver;

  constructor(private readonly container: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({antialias: true});
    this.renderer.setPixelRatio(window.devicePixelRatio);
    this.renderer.domElement.classList.add('scene-canvas');
    container.appendChild(this.renderer.domElement);

    this.camera.up.set(0, 0, 1);
    this.camera.position.set(100, -200, 150);
    this.scene.add(this.camera);
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x60646a, 1.6));
    const key = new THREE.DirectionalLight(0xffffff, 1.6);
    key.position.set(0.6, 0.8, 1);
    this.camera.add(key);
    this.scene.add(this.models, this.beds);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.screenSpacePanning = true;
    this.controls.zoomToCursor = true;
    this.controls.addEventListener('change', () => this.requestRender());

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);
    this.resize();
  }

  setColours(colours: ViewerColours): void {
    this.scene.background = new THREE.Color(colours.background);
    this.materials.bed.color.set(colours.bed);
    this.materials.bedUnderside.color.set(colours.bed);
    this.materials.grid.color.set(colours.grid);
    this.materials.gridMajor.color.set(colours.gridMajor);
    this.materials.outline.color.set(colours.outline);
    this.requestRender();
  }

  setScene(scene: LoadedScene | null, plate: PlateSelection): void {
    this.clearContent();
    this.loaded = scene;
    this.plate = plate;
    if (scene) {
      this.buildModels(scene);
      this.buildBeds(scene);
    }
    this.applyVisibility();
    this.view('iso');
  }

  setPlate(plate: PlateSelection): void {
    this.plate = plate;
    this.applyVisibility();
    this.requestRender();
  }

  setBedVisible(visible: boolean): void {
    this.bedVisible = visible;
    this.beds.visible = visible;
    this.requestRender();
  }

  view(direction: ViewDirection): void {
    if (!this.loaded) {
      this.requestRender();
      return;
    }
    const bounds = framingBounds(this.loaded, this.plate);
    if (!bounds) return;
    const box = new THREE.Box3(
      new THREE.Vector3(...bounds.min),
      new THREE.Vector3(...bounds.max)
    );
    const sphere = box.getBoundingSphere(new THREE.Sphere());
    const radius = Math.max(sphere.radius, 1);
    const distance = fitDistance(radius, fieldOfView, this.camera.aspect);
    const offset = new THREE.Vector3(...directionVector(direction))
      .normalize()
      .multiplyScalar(distance);
    this.controls.target.copy(sphere.center);
    this.camera.position.copy(sphere.center).add(offset);
    this.camera.near = Math.max(distance / 200, 0.01);
    this.camera.far = distance * 200;
    this.camera.updateProjectionMatrix();
    this.controls.update();
    this.requestRender();
  }

  dispose(): void {
    cancelAnimationFrame(this.frame);
    this.resizeObserver.disconnect();
    this.controls.dispose();
    this.clearContent();
    Object.values(this.materials).forEach((material) => material.dispose());
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  private buildModels(scene: LoadedScene) {
    const materials = new Map<string, THREE.MeshStandardMaterial>();
    for (const part of scene.summary.parts) {
      const positions = scene.positions.subarray(
        part.vertexOffset * 3,
        (part.vertexOffset + part.vertexCount) * 3
      );
      const indices = scene.indices.subarray(
        part.indexOffset,
        part.indexOffset + part.indexCount
      );
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute(
        'position',
        new THREE.BufferAttribute(positions, 3)
      );
      geometry.setIndex(new THREE.BufferAttribute(indices, 1));
      let material = materials.get(part.colour);
      if (!material) {
        material = new THREE.MeshStandardMaterial({
          color: part.colour,
          flatShading: true,
          roughness: 0.65,
          metalness: 0.05,
          side: THREE.DoubleSide,
        });
        materials.set(part.colour, material);
      }
      const mesh = new THREE.Mesh(geometry, material);
      mesh.name = part.name;
      this.plateGroup(this.plateGroups, this.models, part.plate).add(mesh);
    }
  }

  private buildBeds(scene: LoadedScene) {
    for (const plate of scene.summary.plates) {
      const area = plateBedArea(plate, scene.summary.bed);
      if (!area) continue;
      const group = this.plateGroup(this.bedGroups, this.beds, plate.number);
      const plane = new THREE.PlaneGeometry(area.width, area.depth);
      const surface = new THREE.Mesh(plane, this.materials.bed);
      const underside = new THREE.Mesh(plane, this.materials.bedUnderside);
      for (const mesh of [surface, underside]) {
        mesh.position.set(
          area.minX + area.width / 2,
          area.minY + area.depth / 2,
          -0.05
        );
      }
      group.add(
        surface,
        underside,
        new THREE.LineSegments(
          gridGeometry(area, minorStep),
          this.materials.grid
        ),
        new THREE.LineSegments(
          gridGeometry(area, majorStep),
          this.materials.gridMajor
        ),
        new THREE.LineSegments(outlineGeometry(area), this.materials.outline)
      );
    }
  }

  private plateGroup(
    groups: Map<number, THREE.Group>,
    parent: THREE.Group,
    plate: number
  ): THREE.Group {
    let group = groups.get(plate);
    if (!group) {
      group = new THREE.Group();
      groups.set(plate, group);
      parent.add(group);
    }
    return group;
  }

  private applyVisibility() {
    const shown = new Set(
      this.loaded
        ? visiblePlates(this.loaded, this.plate).map((plate) => plate.number)
        : []
    );
    for (const [plate, group] of this.plateGroups) {
      group.visible = shown.has(plate) || (this.plate === 'all' && plate === 0);
    }
    for (const [plate, group] of this.bedGroups) {
      group.visible = shown.has(plate);
    }
    this.beds.visible = this.bedVisible;
  }

  private clearContent() {
    const sharedMaterials = new Set<THREE.Material>(
      Object.values(this.materials)
    );
    for (const group of [this.models, this.beds]) {
      group.traverse((object) => {
        if (
          object instanceof THREE.Mesh ||
          object instanceof THREE.LineSegments
        ) {
          object.geometry.dispose();
          const material = object.material as THREE.Material;
          if (!sharedMaterials.has(material)) material.dispose();
        }
      });
      group.clear();
    }
    this.plateGroups.clear();
    this.bedGroups.clear();
  }

  private resize() {
    const width = Math.max(this.container.clientWidth, 1);
    const height = Math.max(this.container.clientHeight, 1);
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.requestRender();
  }

  private requestRender() {
    if (this.frame) return;
    this.frame = requestAnimationFrame(() => {
      this.frame = 0;
      this.renderer.render(this.scene, this.camera);
    });
  }
}
