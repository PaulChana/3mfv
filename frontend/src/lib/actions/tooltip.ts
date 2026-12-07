let activeTooltip: HTMLElement | null = null;
let showTimeout: ReturnType<typeof setTimeout> | null = null;
let hideTimeout: ReturnType<typeof setTimeout> | null = null;

const SHOW_DELAY = 500;
const HIDE_DELAY = 100;
const OFFSET = 8;

function createTooltipElement(text: string): HTMLElement {
  const el = document.createElement('div');
  el.className = 'app-tooltip';
  el.textContent = text;
  document.body.appendChild(el);
  return el;
}

function positionTooltip(tooltip: HTMLElement, anchor: HTMLElement) {
  const rect = anchor.getBoundingClientRect();
  const tipRect = tooltip.getBoundingClientRect();

  let top = rect.bottom + OFFSET;
  let left = rect.left + rect.width / 2 - tipRect.width / 2;

  if (top + tipRect.height > window.innerHeight) {
    top = rect.top - tipRect.height - OFFSET;
    tooltip.classList.add('app-tooltip-above');
    tooltip.classList.remove('app-tooltip-below');
  } else {
    tooltip.classList.add('app-tooltip-below');
    tooltip.classList.remove('app-tooltip-above');
  }

  if (left < 4) {
    left = 4;
  }
  if (left + tipRect.width > window.innerWidth - 4) {
    left = window.innerWidth - tipRect.width - 4;
  }

  tooltip.style.top = `${top}px`;
  tooltip.style.left = `${left}px`;
}

function removeActiveTooltip() {
  if (hideTimeout) {
    clearTimeout(hideTimeout);
    hideTimeout = null;
  }
  if (showTimeout) {
    clearTimeout(showTimeout);
    showTimeout = null;
  }
  if (activeTooltip) {
    activeTooltip.remove();
    activeTooltip = null;
  }
}

export function tooltip(node: HTMLElement, text: string) {
  let currentText = text;
  const hasOwnAriaLabel = node.hasAttribute('aria-label');

  node.setAttribute('title', currentText);
  if (!hasOwnAriaLabel) {
    node.setAttribute('aria-label', currentText);
  }

  function onMouseEnter() {
    if (!currentText) {
      return;
    }
    node.setAttribute('title', '');
    removeActiveTooltip();

    showTimeout = setTimeout(() => {
      activeTooltip = createTooltipElement(currentText);
      positionTooltip(activeTooltip, node);
      requestAnimationFrame(() => {
        if (activeTooltip) {
          activeTooltip.classList.add('app-tooltip-visible');
        }
      });
    }, SHOW_DELAY);
  }

  function onMouseLeave() {
    node.setAttribute('title', currentText);
    if (showTimeout) {
      clearTimeout(showTimeout);
      showTimeout = null;
    }
    if (activeTooltip) {
      const tip = activeTooltip;
      tip.classList.remove('app-tooltip-visible');
      hideTimeout = setTimeout(() => {
        tip.remove();
        if (activeTooltip === tip) {
          activeTooltip = null;
        }
      }, HIDE_DELAY);
    }
  }

  node.addEventListener('mouseenter', onMouseEnter);
  node.addEventListener('mouseleave', onMouseLeave);
  node.addEventListener('mousedown', removeActiveTooltip);

  return {
    update(newText: string) {
      currentText = newText;
      node.setAttribute('title', newText);
      if (!hasOwnAriaLabel) {
        node.setAttribute('aria-label', newText);
      }
      if (activeTooltip && showTimeout === null) {
        activeTooltip.textContent = newText;
      }
    },
    destroy() {
      node.removeEventListener('mouseenter', onMouseEnter);
      node.removeEventListener('mouseleave', onMouseLeave);
      node.removeEventListener('mousedown', removeActiveTooltip);
      removeActiveTooltip();
    },
  };
}
