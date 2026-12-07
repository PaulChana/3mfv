import {get} from 'svelte/store';
import {contextMenuStore} from '$lib/stores/ContextMenuStore';

export interface ModalDialogOptions {
  onEscape?: () => void;
}

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
  '[contenteditable="true"]',
].join(',');

const openDialogs: HTMLElement[] = [];

export function topmostDialog(): HTMLElement | null {
  return openDialogs.at(-1) ?? null;
}

function isTopmost(node: HTMLElement): boolean {
  return topmostDialog() === node;
}

function focusableWithin(node: HTMLElement): HTMLElement[] {
  return [...node.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)].filter(
    (el) => !el.closest('[inert]') && el.getClientRects().length > 0
  );
}

function focusInitial(node: HTMLElement) {
  if (!node.isConnected || node.contains(document.activeElement)) return;
  const preferred = node.querySelector<HTMLElement>('[autofocus]');
  (preferred ?? node).focus({preventScroll: true});
}

function trapTab(node: HTMLElement, event: KeyboardEvent) {
  const focusable = focusableWithin(node);
  if (focusable.length === 0) {
    event.preventDefault();
    node.focus({preventScroll: true});
    return;
  }
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  const active = document.activeElement;
  const focusIsInside = active instanceof Node && node.contains(active);
  if (
    event.shiftKey &&
    (!focusIsInside || active === first || active === node)
  ) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && (!focusIsInside || active === last)) {
    event.preventDefault();
    first.focus();
  }
}

export function modalDialog(
  node: HTMLElement,
  initialOptions: ModalDialogOptions = {}
) {
  let options = initialOptions;
  const previouslyFocused =
    document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null;

  node.setAttribute('role', node.getAttribute('role') ?? 'dialog');
  node.setAttribute('aria-modal', 'true');
  if (!node.hasAttribute('tabindex')) node.setAttribute('tabindex', '-1');
  openDialogs.push(node);

  function leaveStack() {
    const index = openDialogs.indexOf(node);
    if (index >= 0) openDialogs.splice(index, 1);
  }

  function rejoinStack() {
    if (!openDialogs.includes(node)) openDialogs.push(node);
  }

  function handleKeydown(event: KeyboardEvent) {
    if (!isTopmost(node) || event.defaultPrevented) return;
    if (get(contextMenuStore).visible) {
      if (event.key === 'Escape') {
        event.preventDefault();
        contextMenuStore.hide();
      }
      return;
    }
    if (event.key === 'Escape') {
      if (!options.onEscape) return;
      event.preventDefault();
      options.onEscape();
    } else if (event.key === 'Tab') {
      trapTab(node, event);
    }
  }

  function handleWindowKeydown(event: KeyboardEvent) {
    if (event.target instanceof Node && node.contains(event.target)) return;
    handleKeydown(event);
  }

  node.addEventListener('keydown', handleKeydown);
  window.addEventListener('keydown', handleWindowKeydown);
  node.addEventListener('outrostart', leaveStack);
  node.addEventListener('introstart', rejoinStack);
  queueMicrotask(() => focusInitial(node));

  return {
    update(next: ModalDialogOptions = {}) {
      options = next;
    },
    destroy() {
      node.removeEventListener('keydown', handleKeydown);
      window.removeEventListener('keydown', handleWindowKeydown);
      node.removeEventListener('outrostart', leaveStack);
      node.removeEventListener('introstart', rejoinStack);
      leaveStack();
      const active = document.activeElement;
      const focusWasInDialog =
        active === null || active === document.body || node.contains(active);
      if (!focusWasInDialog) return;
      const restoreTarget = previouslyFocused?.isConnected
        ? previouslyFocused
        : topmostDialog();
      restoreTarget?.focus({preventScroll: true});
    },
  };
}
