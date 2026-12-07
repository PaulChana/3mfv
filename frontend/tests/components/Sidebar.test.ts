import {beforeEach, describe, expect, it, vi} from 'vitest';
import {fireEvent, render, screen} from '@testing-library/svelte';
import {get} from 'svelte/store';
import {invoke} from '@tauri-apps/api/core';
import Sidebar from '$lib/components/Sidebar.svelte';
import {
  contextMenuStore,
  type ContextMenuAction,
} from '$lib/stores/ContextMenuStore';
import {
  expanded,
  filterText,
  library,
  scanError,
  scanStatus,
  selectedPath,
} from '$lib/stores/LibraryStore';
import {sampleLibrary} from '../helpers/library';

function showLibrary() {
  library.set(sampleLibrary());
  expanded.set(new Set(['/prints']));
  selectedPath.set(null);
  scanStatus.set('ready');
}

function visibleNames() {
  return screen
    .getAllByRole('treeitem')
    .map((row) => row.querySelector('.name')?.textContent);
}

beforeEach(() => {
  filterText.set('');
  library.set(null);
  scanStatus.set('idle');
});

describe('Sidebar', () => {
  it('offers to open a folder when none is chosen', async () => {
    const onChooseFolder = vi.fn();
    render(Sidebar, {props: {onChooseFolder}});

    expect(screen.getByText('No folder chosen.')).toBeInTheDocument();
    await fireEvent.click(screen.getByText('Open Folder…'));

    expect(onChooseFolder).toHaveBeenCalledOnce();
  });

  it('shows the error when a folder cannot be read', () => {
    scanStatus.set('failed');
    scanError.set('Could not read /gone');
    render(Sidebar, {props: {onChooseFolder: vi.fn()}});

    expect(screen.getByRole('alert')).toHaveTextContent('Could not read /gone');
  });

  it('shows the folder tree with subfolders first', () => {
    showLibrary();
    render(Sidebar, {props: {onChooseFolder: vi.fn()}});

    expect(visibleNames()).toEqual(['prints', 'Brackets', 'benchy.3mf']);
    expect(screen.getAllByTestId('thumbnail')).toHaveLength(1);
  });

  it('expands a folder from its chevron', async () => {
    showLibrary();
    render(Sidebar, {props: {onChooseFolder: vi.fn()}});

    await fireEvent.click(screen.getAllByLabelText('Expand folder (→)')[0]);

    expect(visibleNames()).toEqual([
      'prints',
      'Brackets',
      'Small',
      'left.3mf',
      'benchy.3mf',
    ]);
  });

  it('moves through the tree with the arrow keys', async () => {
    showLibrary();
    render(Sidebar, {props: {onChooseFolder: vi.fn()}});
    const tree = screen.getByTestId('library-tree');

    await fireEvent.keyDown(tree, {key: 'ArrowDown'});
    expect(get(selectedPath)).toBe('/prints');

    await fireEvent.keyDown(tree, {key: 'ArrowDown'});
    await fireEvent.keyDown(tree, {key: 'ArrowRight'});
    expect(get(expanded).has('/prints/Brackets')).toBe(true);

    await fireEvent.keyDown(tree, {key: 'ArrowRight'});
    expect(get(selectedPath)).toBe('/prints/Brackets/Small');

    await fireEvent.keyDown(tree, {key: 'ArrowLeft'});
    expect(get(selectedPath)).toBe('/prints/Brackets');

    await fireEvent.keyDown(tree, {key: 'ArrowLeft'});
    expect(get(expanded).has('/prints/Brackets')).toBe(false);

    await fireEvent.keyDown(tree, {key: 'End'});
    expect(get(selectedPath)).toBe('/prints/benchy.3mf');
  });

  it('selects a file when it is clicked', async () => {
    showLibrary();
    render(Sidebar, {props: {onChooseFolder: vi.fn()}});

    await fireEvent.click(screen.getByText('benchy.3mf'));

    expect(get(selectedPath)).toBe('/prints/benchy.3mf');
  });

  it('filters the tree as you type and clears with Escape', async () => {
    showLibrary();
    render(Sidebar, {props: {onChooseFolder: vi.fn()}});
    const filter = screen.getByTestId('filter');

    await fireEvent.input(filter, {target: {value: 'tiny'}});
    expect(visibleNames()).toEqual(['prints', 'Brackets', 'Small', 'tiny.3mf']);

    await fireEvent.input(filter, {target: {value: 'nothing'}});
    expect(screen.getByText('No files match the filter.')).toBeInTheDocument();

    await fireEvent.keyDown(filter, {key: 'Escape'});
    expect(get(filterText)).toBe('');
    expect(visibleNames()).toEqual(['prints', 'Brackets', 'benchy.3mf']);
  });
});

describe('Sidebar file changes', () => {
  it('renames the selected file inline with Return', async () => {
    showLibrary();
    vi.mocked(invoke).mockImplementation(async (command) =>
      command === 'rename_path' ? '/prints/boat.3mf' : sampleLibrary()
    );
    selectedPath.set('/prints/benchy.3mf');
    render(Sidebar, {props: {onChooseFolder: vi.fn()}});

    await fireEvent.keyDown(screen.getByTestId('library-tree'), {key: 'Enter'});
    const field = screen.getByTestId('rename-field') as HTMLInputElement;
    expect(field.value).toBe('benchy.3mf');
    await fireEvent.input(field, {target: {value: 'boat'}});
    await fireEvent.keyDown(field, {key: 'Enter'});

    await vi.waitFor(() =>
      expect(invoke).toHaveBeenCalledWith('rename_path', {
        path: '/prints/benchy.3mf',
        newName: 'boat.3mf',
      })
    );
    await vi.waitFor(() =>
      expect(screen.queryByTestId('rename-field')).not.toBeInTheDocument()
    );
  });

  it('does not rename the root folder', async () => {
    showLibrary();
    selectedPath.set('/prints');
    render(Sidebar, {props: {onChooseFolder: vi.fn()}});

    await fireEvent.keyDown(screen.getByTestId('library-tree'), {key: 'Enter'});

    expect(screen.queryByTestId('rename-field')).not.toBeInTheDocument();
  });

  it('asks before moving a file to the Trash with ⌘⌫', async () => {
    showLibrary();
    vi.mocked(invoke).mockResolvedValue(sampleLibrary());
    selectedPath.set('/prints/benchy.3mf');
    render(Sidebar, {props: {onChooseFolder: vi.fn()}});

    await fireEvent.keyDown(screen.getByTestId('library-tree'), {
      key: 'Backspace',
      metaKey: true,
    });
    expect(invoke).not.toHaveBeenCalledWith('trash_path', expect.anything());
    const buttons = await screen.findAllByRole('button', {
      name: 'Move to Trash',
    });
    await fireEvent.click(buttons[buttons.length - 1]);

    await vi.waitFor(() =>
      expect(invoke).toHaveBeenCalledWith('trash_path', {
        path: '/prints/benchy.3mf',
      })
    );
  });

  it('explains why a rename failed', async () => {
    showLibrary();
    vi.mocked(invoke).mockRejectedValue('exists');
    selectedPath.set('/prints/benchy.3mf');
    render(Sidebar, {props: {onChooseFolder: vi.fn()}});

    await fireEvent.keyDown(screen.getByTestId('library-tree'), {key: 'Enter'});
    const field = screen.getByTestId('rename-field');
    await fireEvent.input(field, {target: {value: 'other.3mf'}});
    await fireEvent.keyDown(field, {key: 'Enter'});

    expect(
      await screen.findByText(/already exists in this folder/)
    ).toBeInTheDocument();
  });
});

describe('Sidebar context menu', () => {
  function menuLabels() {
    return get(contextMenuStore).items.map((item) =>
      'label' in item ? item.label : '—'
    );
  }

  function menuItem(label: string) {
    return get(contextMenuStore).items.find(
      (item): item is ContextMenuAction =>
        'label' in item && item.label === label
    );
  }

  function rowNamed(name: string) {
    return screen
      .getAllByRole('treeitem')
      .find((row) => row.querySelector('.name')?.textContent === name)!;
  }

  it('has no settings button', () => {
    showLibrary();
    render(Sidebar, {props: {onChooseFolder: vi.fn()}});

    expect(
      screen.queryByRole('button', {name: 'Settings'})
    ).not.toBeInTheDocument();
  });

  it('opens a file in Bambu Studio', async () => {
    showLibrary();
    vi.mocked(invoke).mockResolvedValue(undefined);
    render(Sidebar, {props: {onChooseFolder: vi.fn()}});

    await fireEvent.contextMenu(rowNamed('benchy.3mf'));
    expect(menuLabels()[0]).toBe('Open in Bambu Studio');
    menuItem('Open in Bambu Studio')!.onClick!();

    expect(invoke).toHaveBeenCalledWith('open_in_bambu_studio', {
      path: '/prints/benchy.3mf',
    });
  });

  it('only offers Bambu Studio for files', async () => {
    showLibrary();
    render(Sidebar, {props: {onChooseFolder: vi.fn()}});

    await fireEvent.contextMenu(rowNamed('Brackets'));

    expect(menuLabels()).not.toContain('Open in Bambu Studio');
  });

  it('explains when Bambu Studio is not installed', async () => {
    showLibrary();
    vi.mocked(invoke).mockRejectedValue('bambu-missing');
    render(Sidebar, {props: {onChooseFolder: vi.fn()}});

    await fireEvent.contextMenu(rowNamed('benchy.3mf'));
    menuItem('Open in Bambu Studio')!.onClick!();

    expect(
      await screen.findByText('Bambu Studio isn’t installed.')
    ).toBeInTheDocument();
  });
});
