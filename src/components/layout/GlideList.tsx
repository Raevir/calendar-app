import { Component, createRef, ReactNode } from "react";

const GLIDE_MS = 250;
const GLIDE: KeyframeAnimationOptions = { duration: GLIDE_MS, easing: "ease-out" };

interface Point { x: number; y: number }
interface Snapshot { listTop: number; centers: Map<Element, Point> }

/** Centers, since a card shrinking as it fades out keeps its center. */
function centerOf(element: Element): Point {
  const r = element.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}

/**
 * A list whose items glide to their new places when one is taken out or put in, instead of jumping.
 * When more changes at once (another filter), the new list is simply there.
 * A class, for getSnapshotBeforeUpdate: the places right before the change, also mid-glide.
 */
export class GlideList extends Component<{ className?: string; children: ReactNode }> {
  private list = createRef<HTMLDivElement>();
  private glides = new Map<Element, Animation>();

  getSnapshotBeforeUpdate(): Snapshot | null {
    const list = this.list.current;
    if (!list) return null;
    return {
      listTop: list.getBoundingClientRect().top,
      centers: new Map([...list.children].map(item => [item, centerOf(item)])),
    };
  }

  componentDidUpdate(_props: unknown, _state: unknown, before: Snapshot | null) {
    const list = this.list.current;
    if (!list || !before) return;
    const items = [...list.children];
    const stayed = items.filter(item => before.centers.has(item));
    const added = items.length - stayed.length;
    const removed = before.centers.size - stayed.length;
    if (added + removed === 0) return;

    this.glides.forEach(glide => glide.cancel());
    this.glides.clear();
    if (added > 1 || removed > 1 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    // A page that got shorter may have had to scroll up: the whole list glides along with that.
    const listTop = list.getBoundingClientRect().top;
    const places = stayed.map(item => ({ item, from: before.centers.get(item)!, to: centerOf(item) }));
    this.glide(list, 0, before.listTop - listTop);

    for (const { item, from, to } of places) {
      const dx = from.x - to.x;
      const dy = (from.y - before.listTop) - (to.y - listTop);
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) continue;
      // To another row: appears there, rather than flying across the others.
      if (Math.abs(dx) >= 1 && Math.abs(dy) >= 1) item.animate([{ opacity: 0 }, {}], GLIDE);
      else this.glide(item, dx, dy);
    }
  }

  private glide(element: Element, dx: number, dy: number) {
    if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
    this.glides.set(element, element.animate([{ translate: `${dx}px ${dy}px` }, { translate: "0px 0px" }], GLIDE));
  }

  render() {
    return <div ref={this.list} className={this.props.className}>{this.props.children}</div>;
  }
}
