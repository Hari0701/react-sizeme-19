interface Detector {
  listenTo(element: Element, callback: (element: Element) => void): void;
  uninstall(element: Element): void;
}

// One ResizeObserver per element. The `strategy` option of react-sizeme is
// accepted but has no effect here.
function resizeDetector(_strategy?: string): Detector {
  const observers = new Map<Element, { observer: ResizeObserver; frame: number }>();

  return {
    listenTo(element, callback) {
      // Server rendering and very old browsers
      if (typeof ResizeObserver === 'undefined') return;

      const entry = {
        frame: 0,
        // Wait a frame, so a state update can't cause a "ResizeObserver loop" error
        observer: new ResizeObserver(() => {
          cancelAnimationFrame(entry.frame);
          entry.frame = requestAnimationFrame(() => callback(element));
        }),
      };
      observers.set(element, entry);
      entry.observer.observe(element);
    },

    uninstall(element) {
      const entry = observers.get(element);
      if (!entry) return;
      cancelAnimationFrame(entry.frame);
      entry.observer.disconnect();
      observers.delete(element);
    },
  };
}

export = resizeDetector;
