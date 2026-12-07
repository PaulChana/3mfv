export function whenVisible(node: HTMLElement, onVisible: () => void) {
  let callback = onVisible;
  if (typeof IntersectionObserver === 'undefined') {
    callback();
    return {update: (next: () => void) => (callback = next)};
  }
  const observer = new IntersectionObserver(
    (entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        observer.disconnect();
        callback();
      }
    },
    {rootMargin: '200px'}
  );
  observer.observe(node);
  return {
    update: (next: () => void) => (callback = next),
    destroy: () => observer.disconnect(),
  };
}
