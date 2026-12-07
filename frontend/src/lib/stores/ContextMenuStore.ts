import {writable} from 'svelte/store';
import type {ComponentType} from 'svelte';

export interface ContextMenuAction {
  type?: 'item';
  label: string;
  icon?: ComponentType;
  onClick?: () => void;
  variant?: 'default' | 'danger';
  checked?: boolean;
  disabled?: boolean;
  children?: ContextMenuItem[];
}

export interface ContextMenuDivider {
  type: 'divider';
}

export interface ContextMenuHeader {
  type: 'header';
  label: string;
}

export type ContextMenuItem =
  | ContextMenuAction
  | ContextMenuDivider
  | ContextMenuHeader;

export interface ContextMenuAnchor {
  top: number;
  bottom: number;
}

export interface ContextMenuState {
  visible: boolean;
  x: number;
  y: number;
  items: ContextMenuItem[];
  anchor: ContextMenuAnchor | null;
}

function createContextMenuStore() {
  const {subscribe, set, update} = writable<ContextMenuState>({
    visible: false,
    x: 0,
    y: 0,
    items: [],
    anchor: null,
  });

  return {
    subscribe,
    show: (
      x: number,
      y: number,
      items: ContextMenuItem[],
      anchor: ContextMenuAnchor | null = null
    ) => {
      set({visible: true, x, y, items, anchor});
    },
    hide: () => {
      update((state) => ({...state, visible: false}));
    },
    clear: () => {
      set({visible: false, x: 0, y: 0, items: [], anchor: null});
    },
  };
}

export const contextMenuStore = createContextMenuStore();
