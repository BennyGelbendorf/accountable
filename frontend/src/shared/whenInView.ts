const NEARBY = "200px"; // so that a picture is usually there before it is scrolled to

const waiting = new WeakMap<Element, () => void>();
let observer: IntersectionObserver | undefined;

/** Tells once, when the element is in the window or close to it. All of them share one observer. */
export function whenInView(element: Element, tell: () => void) {
  observer ??= new IntersectionObserver(
    (changes, self) => {
      for (const { isIntersecting, target } of changes) {
        if (!isIntersecting) continue;
        self.unobserve(target);
        waiting.get(target)?.();
      }
    },
    { rootMargin: NEARBY },
  );
  waiting.set(element, tell);
  observer.observe(element);
  return () => {
    waiting.delete(element);
    observer?.unobserve(element);
  };
}
