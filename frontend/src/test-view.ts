/** Whether whatever is drawn counts as in view. Each test starts with true. */
export const view = { isInView: true };

/** Takes the place of the browser's "is it in view" check, which jsdom doesn't have. */
export class ViewStandIn {
  static watched = new Map<Element, () => void>();

  constructor(private callback: IntersectionObserverCallback) {}

  observe(target: Element) {
    const tell = () =>
      this.callback(
        [{ isIntersecting: view.isInView, target } as IntersectionObserverEntry],
        this as unknown as IntersectionObserver,
      );
    ViewStandIn.watched.set(target, tell);
    tell();
  }

  unobserve(target: Element) {
    ViewStandIn.watched.delete(target);
  }

  disconnect() {} // for Radix's tooltips, which use it too
}

/** Brings everything into view, as scrolling does. */
export function scrollIntoView() {
  view.isInView = true;
  [...ViewStandIn.watched.values()].forEach((tell) => tell());
}
