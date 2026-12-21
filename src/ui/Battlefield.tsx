import { useEffect, useRef } from 'preact/hooks';
import type { GameController } from '../game/controller';
import { createBattlefield } from '../render/battlefield';

/** Hosts the PixiJS canvas; the renderer owns everything inside the container. */
export function Battlefield({ controller }: { controller: GameController }) {
  const container = useRef<HTMLDivElement>(null);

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

  return <div class="battlefield-canvas" ref={container} />;
}
