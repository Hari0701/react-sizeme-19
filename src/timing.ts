type Callback = (element: Element) => void;

/** Runs at once, then at most every `ms`, always finishing with the latest call. */
export function throttle(ms: number, fn: Callback): Callback {
  let last = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  return (element) => {
    clearTimeout(timer);
    const run = () => {
      last = Date.now();
      fn(element);
    };
    const wait = ms - (Date.now() - last);
    if (wait <= 0) run();
    else timer = setTimeout(run, wait);
  };
}

/** Runs once calls have stopped for `ms`. */
export function debounce(ms: number, fn: Callback): Callback {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return (element) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(element), ms);
  };
}
