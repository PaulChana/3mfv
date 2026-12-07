import type {LibraryNode} from '$lib/types/library';

export function file(path: string, size = 1200): LibraryNode {
  return {
    name: path.split('/').pop()!,
    path,
    isDir: false,
    fileCount: 1,
    size,
    modified: 1,
    children: [],
  };
}

export function folder(path: string, children: LibraryNode[]): LibraryNode {
  return {
    name: path.split('/').pop()!,
    path,
    isDir: true,
    fileCount: children.reduce((sum, child) => sum + child.fileCount, 0),
    size: children.reduce((sum, child) => sum + child.size, 0),
    modified: 1,
    children,
  };
}

export function sampleLibrary(): LibraryNode {
  return folder('/prints', [
    folder('/prints/Brackets', [
      folder('/prints/Brackets/Small', [
        file('/prints/Brackets/Small/tiny.3mf'),
      ]),
      file('/prints/Brackets/left.3mf'),
    ]),
    file('/prints/benchy.3mf'),
  ]);
}
