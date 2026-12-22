import { useEffect, useRef, useState } from 'preact/hooks';
import type { GameController } from '../game/controller';
import { createBattlefield } from '../render/battlefield';
import { battlefieldTransform } from '../render/geometry';
import { SlotMenu } from './SlotMenu';
import { SlotSiteBubble } from './SlotSiteBubble';

/**
 * Hosts the PixiJS canvas (the renderer owns everything inside its container)
 * and the HTML overlays positioned over it: the Slot menu and the Slot Site bubble.
 */
export function Battlefield({ controller }: { controller: GameController }) {
  const container = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });

  useEffect(() => {
    const element = container.current;
    if (!element) return;
    let disposed = false;
    const renderer = createBattlefield(element, controller);
    void renderer.then((instance) => {
      if (disposed) instance.destroy();
    });
    return () => {
      disposed = true;
      void renderer.then((instance) => instance.destroy());
    };
  }, [controller]);

  useEffect(() => {
    const element = container.current;
    if (!element) return;
    const measure = () => setSize({ width: element.clientWidth, height: element.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const transform = battlefieldTransform(size.width, size.height, controller.run.config.battlefield.radius);
  return (
    <>
      <div class="battlefield-canvas" ref={container} />
      <SlotSiteBubble controller={controller} transform={transform} />
      <SlotMenu controller={controller} transform={transform} area={size} canvasHost={container} />
    </>
  );
}
