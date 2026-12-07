import {derived, get, writable} from 'svelte/store';
import {invoke} from '@tauri-apps/api/core';
import type {LibraryNode, LibraryRow} from '$lib/types/library';
import {setLastFolder} from './PreferencesStore';

export type ScanStatus = 'idle' | 'scanning' | 'ready' | 'failed';

export const library = writable<LibraryNode | null>(null);
export const scanStatus = writable<ScanStatus>('idle');
export const scanError = writable<string | null>(null);
export const expanded = writable<Set<string>>(new Set());
export const selectedPath = writable<string | null>(null);
export const filterText = writable('');

export function flattenRows(
  root: LibraryNode | null,
  open: Set<string>
): LibraryRow[] {
  const rows: LibraryRow[] = [];
  function visit(node: LibraryNode, depth: number, parent: string | null) {
    rows.push({node, depth, parent});
    if (node.isDir && open.has(node.path)) {
      for (const child of node.children) visit(child, depth + 1, node.path);
    }
  }
  if (root) visit(root, 0, null);
  return rows;
}

export function findNode(
  root: LibraryNode | null,
  path: string | null
): LibraryNode | null {
  if (!root || path === null) return null;
  if (root.path === path) return root;
  for (const child of root.children) {
    const found = findNode(child, path);
    if (found) return found;
  }
  return null;
}

export function ancestorsOf(root: LibraryNode, path: string): string[] {
  function walk(node: LibraryNode, trail: string[]): string[] | null {
    if (node.path === path) return trail;
    for (const child of node.children) {
      const found = walk(child, [...trail, node.path]);
      if (found) return found;
    }
    return null;
  }
  return walk(root, []) ?? [];
}

function existingPaths(root: LibraryNode, paths: Set<string>): Set<string> {
  return new Set([...paths].filter((p) => findNode(root, p)?.isDir));
}

export function filterTree(
  root: LibraryNode | null,
  query: string
): LibraryNode | null {
  const needle = query.trim().toLocaleLowerCase();
  if (!root || !needle) return root;
  function prune(node: LibraryNode): LibraryNode | null {
    if (!node.isDir) {
      return node.name.toLocaleLowerCase().includes(needle) ? node : null;
    }
    const children = node.children
      .map(prune)
      .filter((child): child is LibraryNode => child !== null);
    if (children.length === 0) return null;
    return {
      ...node,
      children,
      fileCount: children.reduce((sum, child) => sum + child.fileCount, 0),
    };
  }
  return prune(root) ?? {...root, children: [], fileCount: 0};
}

export function folderPaths(root: LibraryNode | null): Set<string> {
  const paths = new Set<string>();
  function visit(node: LibraryNode) {
    if (!node.isDir) return;
    paths.add(node.path);
    node.children.forEach(visit);
  }
  if (root) visit(root);
  return paths;
}

export const visibleTree = derived(
  [library, filterText],
  ([$library, $filterText]) => filterTree($library, $filterText)
);

export const openFolders = derived(
  [visibleTree, expanded, filterText],
  ([$visibleTree, $expanded, $filterText]) =>
    $filterText.trim() ? folderPaths($visibleTree) : $expanded
);

export const rows = derived(
  [visibleTree, openFolders],
  ([$visibleTree, $openFolders]) => flattenRows($visibleTree, $openFolders)
);

export const selectedFile = derived(
  [library, selectedPath],
  ([$library, $selectedPath]) => {
    const node = findNode($library, $selectedPath);
    return node && !node.isDir ? node : null;
  }
);

let scanGeneration = 0;

async function scan(path: string): Promise<LibraryNode | null> {
  const generation = ++scanGeneration;
  try {
    const tree = await invoke<LibraryNode>('scan_folder', {path});
    return generation === scanGeneration ? tree : null;
  } catch (error) {
    if (generation === scanGeneration) {
      scanError.set(String(error));
      scanStatus.set('failed');
    }
    return null;
  }
}

export async function openFolder(path: string): Promise<void> {
  library.set(null);
  filterText.set('');
  selectedPath.set(null);
  expanded.set(new Set([path]));
  scanError.set(null);
  scanStatus.set('scanning');
  await setLastFolder(path);
  const tree = await scan(path);
  if (!tree) return;
  library.set(tree);
  scanStatus.set('ready');
  try {
    await invoke('watch_folder', {path});
  } catch (error) {
    console.error('Failed to watch folder:', error);
  }
}

export async function refreshFolder(): Promise<void> {
  const current = get(library);
  if (!current) return;
  const tree = await scan(current.path);
  if (!tree) return;
  library.set(tree);
  expanded.update((open) => existingPaths(tree, open));
  selectedPath.update((path) => (findNode(tree, path) ? path : null));
}

export function toggleExpanded(path: string): void {
  expanded.update((open) => {
    const next = new Set(open);
    if (next.has(path)) next.delete(path);
    else next.add(path);
    return next;
  });
}

export function setExpanded(path: string, isOpen: boolean): void {
  expanded.update((open) => {
    if (open.has(path) === isOpen) return open;
    const next = new Set(open);
    if (isOpen) next.add(path);
    else next.delete(path);
    return next;
  });
}

export function setSubtreeExpanded(node: LibraryNode, isOpen: boolean): void {
  const folders: string[] = [];
  function collect(n: LibraryNode) {
    if (!n.isDir) return;
    folders.push(n.path);
    n.children.forEach(collect);
  }
  collect(node);
  expanded.update((open) => {
    const next = new Set(open);
    for (const path of folders) {
      if (isOpen) next.add(path);
      else next.delete(path);
    }
    return next;
  });
}

export function select(path: string): void {
  selectedPath.set(path);
}

export function reveal(path: string): void {
  const root = get(library);
  if (!root) return;
  expanded.update((open) => {
    const next = new Set(open);
    for (const ancestor of ancestorsOf(root, path)) next.add(ancestor);
    return next;
  });
  selectedPath.set(path);
}

export function replacePathPrefix(
  path: string,
  from: string,
  to: string
): string {
  if (path === from) return to;
  if (path.startsWith(`${from}/`)) return to + path.slice(from.length);
  return path;
}

export function withModelExtension(name: string, isDir: boolean): string {
  const trimmed = name.trim();
  if (isDir || !trimmed || /\.3mf$/i.test(trimmed)) return trimmed;
  return `${trimmed}.3mf`;
}

export async function renameItem(
  path: string,
  newName: string
): Promise<string> {
  const isDir = findNode(get(library), path)?.isDir ?? false;
  const target = await invoke<string>('rename_path', {
    path,
    newName: withModelExtension(newName, isDir),
  });
  if (target !== path) {
    expanded.update(
      (open) =>
        new Set([...open].map((p) => replacePathPrefix(p, path, target)))
    );
    selectedPath.update((selected) =>
      selected === null ? null : replacePathPrefix(selected, path, target)
    );
    await refreshFolder();
  }
  return target;
}

function isWithin(path: string, folder: string): boolean {
  return path === folder || path.startsWith(`${folder}/`);
}

export function selectionAfterRemoving(
  visible: LibraryRow[],
  path: string
): string | null {
  const index = visible.findIndex((row) => row.node.path === path);
  if (index < 0) return null;
  const after = visible
    .slice(index + 1)
    .find((row) => !isWithin(row.node.path, path));
  return after?.node.path ?? visible[index - 1]?.node.path ?? null;
}

export async function trashItem(path: string): Promise<void> {
  const next = selectionAfterRemoving(get(rows), path);
  await invoke('trash_path', {path});
  selectedPath.update((selected) =>
    selected !== null && isWithin(selected, path) ? next : selected
  );
  await refreshFolder();
}
