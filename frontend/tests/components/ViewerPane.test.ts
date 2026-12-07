import {beforeEach, describe, expect, it, vi} from 'vitest';
import {fireEvent, render, screen} from '@testing-library/svelte';
import {get} from 'svelte/store';
import ViewerPane from '$lib/components/ViewerPane.svelte';
import {
  currentScene,
  loadError,
  loadStatus,
  selectedPlate,
  showBed,
  viewRequest,
} from '$lib/stores/ViewerStore';
import {file} from '../helpers/library';
import {scene} from '../helpers/scene';

vi.mock('$lib/viewer/SceneView', () => ({
  SceneView: class {
    setColours = vi.fn();
    setScene = vi.fn();
    setPlate = vi.fn();
    setBedVisible = vi.fn();
    view = vi.fn();
    dispose = vi.fn();
  },
}));

function showScene(plates: number) {
  currentScene.set(scene(plates));
  selectedPlate.set(1);
  loadStatus.set('ready');
}

beforeEach(() => {
  showBed.set(true);
});

describe('ViewerPane', () => {
  it('shows the title, file name and triangle count', () => {
    showScene(2);
    render(ViewerPane, {props: {file: file('/prints/holder.3mf')}});

    expect(screen.getByRole('heading')).toHaveTextContent('Holder');
    expect(screen.getByText('holder.3mf')).toBeInTheDocument();
    expect(screen.getByText('2 triangles')).toBeInTheDocument();
    expect(screen.getByText('BambuStudio')).toBeInTheDocument();
  });

  it('lists the plates and switches between them', async () => {
    showScene(3);
    render(ViewerPane, {props: {file: file('/prints/holder.3mf')}});

    const tabs = screen.getAllByRole('tab');
    expect(tabs).toHaveLength(4);
    await fireEvent.click(tabs[2]);
    expect(get(selectedPlate)).toBe(3);
    await fireEvent.click(screen.getByText('All plates'));
    expect(get(selectedPlate)).toBe('all');
  });

  it('hides the plate strip for a single plate', () => {
    showScene(1);
    render(ViewerPane, {props: {file: file('/prints/holder.3mf')}});

    expect(screen.queryByRole('tablist')).not.toBeInTheDocument();
  });

  it('shows why a file could not be read', () => {
    currentScene.set(null);
    loadStatus.set('failed');
    loadError.set('Could not open broken.3mf');
    render(ViewerPane, {props: {file: file('/prints/broken.3mf')}});

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Could not open broken.3mf'
    );
  });

  it('changes the view from the keyboard', async () => {
    showScene(2);
    render(ViewerPane, {props: {file: file('/prints/holder.3mf')}});

    await fireEvent.keyDown(window, {key: '2'});
    expect(get(viewRequest).direction).toBe('top');

    await fireEvent.keyDown(window, {key: 'b'});
    expect(get(showBed)).toBe(false);

    await fireEvent.keyDown(window, {key: 'a'});
    expect(get(selectedPlate)).toBe('all');
  });

  it('leaves shortcuts with modifier keys alone', async () => {
    showScene(2);
    render(ViewerPane, {props: {file: file('/prints/holder.3mf')}});

    await fireEvent.keyDown(window, {key: 'b', metaKey: true});

    expect(get(showBed)).toBe(true);
  });

  it('changes the view from the toolbar', async () => {
    showScene(2);
    render(ViewerPane, {props: {file: file('/prints/holder.3mf')}});

    await fireEvent.click(screen.getByText('Front'));

    expect(get(viewRequest).direction).toBe('front');
  });
});
