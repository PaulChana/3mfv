export interface LibraryNode {
  name: string;
  path: string;
  isDir: boolean;
  fileCount: number;
  size: number;
  modified: number;
  children: LibraryNode[];
}

export interface LibraryRow {
  node: LibraryNode;
  depth: number;
  parent: string | null;
}
