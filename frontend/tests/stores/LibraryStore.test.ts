import {beforeEach, describe, expect, it, vi} from 'vitest';
import {get} from 'svelte/store';
import {invoke} from '@tauri-apps/api/core';
import {
  ancestorsOf,
  expanded,
  filterText,
  filterTree,
  findNode,
  folderPaths,
  flattenRows,
  library,
  openFolder,
  refreshFolder,
  renameItem,
  replacePathPrefix,
  reveal,
  rows,
  scanError,
  scanStatus,
  selectedFile,
  selectedPath,
  selectionAfterRemoving,
  setSubtreeExpanded,
  toggleExpanded,
  trashItem,
  withModelExtension,
} from '$lib/stores/LibraryStore';
import {lastFolder} from '$lib/stores/PreferencesStore';
import {file, folder, sampleLibrary} from '../helpers/library';

const mockedInvoke = vi.mocked(invoke);

function paths() {
  return get(rows).map((row) => row.node.path);
}

beforeEach(() => {
  mockedInvoke.mockReset();
  library.set(null);
  expanded.set(new Set());
  selectedPath.set(null);
  scanStatus.set('idle');
  filterText.set('');
});

describe('flattenRows', () => {
  it('shows only the children of expanded folders', () => {
    const tree = sampleLibrary();

    const visible = flattenRows(tree, new Set(['/prints']));

    expect(visible.map((row) => row.node.path)).toEqual([
      '/prints',
      '/prints/Brackets',
      '/prints/benchy.3mf',
    ]);
    expect(visible.map((row) => row.depth)).toEqual([0, 1, 1]);
    expect(visible[1].parent).toBe('/prints');
  });

  it('is empty without a library', () => {
    expect(flattenRows(null, new Set())).toEqual([]);
  });
});

describe('tree lookups', () => {
  it('finds nested nodes and their ancestors', () => {
    const tree = sampleLibrary();

    expect(findNode(tree, '/prints/Brackets/left.3mf')?.name).toBe('left.3mf');
    expect(findNode(tree, '/elsewhere')).toBeNull();
    expect(ancestorsOf(tree, '/prints/Brackets/Small/tiny.3mf')).toEqual([
      '/prints',
      '/prints/Brackets',
      '/prints/Brackets/Small',
    ]);
  });
});

describe('opening a folder', () => {
  it('scans it, expands the root, watches it and remembers it', async () => {
    mockedInvoke.mockResolvedValueOnce(sampleLibrary());
    mockedInvoke.mockResolvedValueOnce(undefined);

    await openFolder('/prints');

    expect(mockedInvoke).toHaveBeenCalledWith('scan_folder', {path: '/prints'});
    expect(mockedInvoke).toHaveBeenCalledWith('watch_folder', {
      path: '/prints',
    });
    expect(get(scanStatus)).toBe('ready');
    expect(get(lastFolder)).toBe('/prints');
    expect(paths()).toEqual([
      '/prints',
      '/prints/Brackets',
      '/prints/benchy.3mf',
    ]);
  });

  it('reports a folder that cannot be read', async () => {
    mockedInvoke.mockRejectedValueOnce('Could not read /gone');

    await openFolder('/gone');

    expect(get(scanStatus)).toBe('failed');
    expect(get(scanError)).toBe('Could not read /gone');
    expect(get(library)).toBeNull();
  });
});

describe('refreshing', () => {
  it('keeps what is still there and drops what has gone', async () => {
    library.set(sampleLibrary());
    expanded.set(new Set(['/prints', '/prints/Brackets']));
    selectedPath.set('/prints/Brackets/left.3mf');
    mockedInvoke.mockResolvedValueOnce(
      folder('/prints', [file('/prints/benchy.3mf')])
    );

    await refreshFolder();

    expect([...get(expanded)]).toEqual(['/prints']);
    expect(get(selectedPath)).toBeNull();
    expect(paths()).toEqual(['/prints', '/prints/benchy.3mf']);
  });

  it('keeps the selection when the file is still there', async () => {
    library.set(sampleLibrary());
    expanded.set(new Set(['/prints']));
    selectedPath.set('/prints/benchy.3mf');
    mockedInvoke.mockResolvedValueOnce(sampleLibrary());

    await refreshFolder();

    expect(get(selectedPath)).toBe('/prints/benchy.3mf');
  });
});

describe('expanding and selecting', () => {
  it('toggles one folder or a whole subtree', () => {
    const tree = sampleLibrary();
    library.set(tree);
    expanded.set(new Set(['/prints']));

    toggleExpanded('/prints/Brackets');
    expect(paths()).toContain('/prints/Brackets/left.3mf');

    setSubtreeExpanded(tree, false);
    expect(paths()).toEqual(['/prints']);

    setSubtreeExpanded(tree, true);
    expect(paths()).toContain('/prints/Brackets/Small/tiny.3mf');
  });

  it('reveals a file by expanding its folders', () => {
    library.set(sampleLibrary());

    reveal('/prints/Brackets/Small/tiny.3mf');

    expect(paths()).toContain('/prints/Brackets/Small/tiny.3mf');
    expect(get(selectedFile)?.name).toBe('tiny.3mf');
  });

  it('only treats files as the selected file', () => {
    library.set(sampleLibrary());
    selectedPath.set('/prints/Brackets');

    expect(get(selectedFile)).toBeNull();
  });
});

describe('filtering', () => {
  it('keeps matching files and the folders that hold them', () => {
    const filtered = filterTree(sampleLibrary(), 'TINY');

    expect(filtered?.fileCount).toBe(1);
    expect(
      flattenRows(filtered, folderPaths(filtered)).map((row) => row.node.name)
    ).toEqual(['prints', 'Brackets', 'Small', 'tiny.3mf']);
  });

  it('keeps the root when nothing matches', () => {
    const filtered = filterTree(sampleLibrary(), 'gear');

    expect(filtered?.path).toBe('/prints');
    expect(filtered?.children).toEqual([]);
  });

  it('opens every matching folder while filtering', () => {
    library.set(sampleLibrary());
    expanded.set(new Set(['/prints']));

    filterText.set('left');

    expect(paths()).toEqual([
      '/prints',
      '/prints/Brackets',
      '/prints/Brackets/left.3mf',
    ]);
    filterText.set('');
    expect(paths()).toEqual([
      '/prints',
      '/prints/Brackets',
      '/prints/benchy.3mf',
    ]);
  });
});

describe('renaming', () => {
  it('replaces a path or the start of the paths beneath it', () => {
    expect(replacePathPrefix('/a/b', '/a/b', '/a/c')).toBe('/a/c');
    expect(replacePathPrefix('/a/b/x.3mf', '/a/b', '/a/c')).toBe('/a/c/x.3mf');
    expect(replacePathPrefix('/a/bb/x.3mf', '/a/b', '/a/c')).toBe(
      '/a/bb/x.3mf'
    );
  });

  it('keeps the 3MF extension on files only', () => {
    expect(withModelExtension(' part ', false)).toBe('part.3mf');
    expect(withModelExtension('part.3MF', false)).toBe('part.3MF');
    expect(withModelExtension('Parts', true)).toBe('Parts');
  });

  it('renames a folder and keeps it open and selected', async () => {
    library.set(sampleLibrary());
    expanded.set(
      new Set(['/prints', '/prints/Brackets', '/prints/Brackets/Small'])
    );
    selectedPath.set('/prints/Brackets/Small/tiny.3mf');
    const renamed = folder('/prints', [
      folder('/prints/Mounts', [
        folder('/prints/Mounts/Small', [file('/prints/Mounts/Small/tiny.3mf')]),
        file('/prints/Mounts/left.3mf'),
      ]),
      file('/prints/benchy.3mf'),
    ]);
    mockedInvoke.mockImplementation(async (command) =>
      command === 'rename_path' ? '/prints/Mounts' : renamed
    );

    await expect(renameItem('/prints/Brackets', 'Mounts')).resolves.toBe(
      '/prints/Mounts'
    );

    expect(mockedInvoke).toHaveBeenCalledWith('rename_path', {
      path: '/prints/Brackets',
      newName: 'Mounts',
    });
    expect([...get(expanded)].sort()).toEqual([
      '/prints',
      '/prints/Mounts',
      '/prints/Mounts/Small',
    ]);
    expect(get(selectedPath)).toBe('/prints/Mounts/Small/tiny.3mf');
  });

  it('adds the extension when a file loses it', async () => {
    library.set(sampleLibrary());
    mockedInvoke.mockImplementation(async (command) =>
      command === 'rename_path' ? '/prints/boat.3mf' : sampleLibrary()
    );

    await renameItem('/prints/benchy.3mf', 'boat');

    expect(mockedInvoke).toHaveBeenCalledWith('rename_path', {
      path: '/prints/benchy.3mf',
      newName: 'boat.3mf',
    });
  });

  it('leaves everything alone when the rename fails', async () => {
    library.set(sampleLibrary());
    selectedPath.set('/prints/benchy.3mf');
    mockedInvoke.mockRejectedValue('exists');

    await expect(renameItem('/prints/benchy.3mf', 'x')).rejects.toBe('exists');
    expect(get(selectedPath)).toBe('/prints/benchy.3mf');
  });
});

describe('moving to the Trash', () => {
  it('selects the next row outside the removed folder', () => {
    const visible = flattenRows(
      sampleLibrary(),
      new Set(['/prints', '/prints/Brackets'])
    );
    expect(selectionAfterRemoving(visible, '/prints/Brackets')).toBe(
      '/prints/benchy.3mf'
    );
    expect(selectionAfterRemoving(visible, '/prints/benchy.3mf')).toBe(
      '/prints/Brackets/left.3mf'
    );
    expect(selectionAfterRemoving(visible, '/missing')).toBeNull();
  });

  it('trashes the item, moves the selection and scans again', async () => {
    library.set(sampleLibrary());
    expanded.set(new Set(['/prints', '/prints/Brackets']));
    selectedPath.set('/prints/Brackets/left.3mf');
    const remaining = folder('/prints', [file('/prints/benchy.3mf')]);
    mockedInvoke.mockImplementation(async (command) =>
      command === 'trash_path' ? undefined : remaining
    );

    await trashItem('/prints/Brackets');

    expect(mockedInvoke).toHaveBeenCalledWith('trash_path', {
      path: '/prints/Brackets',
    });
    expect(get(selectedPath)).toBe('/prints/benchy.3mf');
    expect(paths()).toEqual(['/prints', '/prints/benchy.3mf']);
  });
});
