import { useEffect, useRef, useState } from 'preact/hooks';
import type { GameController } from '../game/controller';
import { t } from '../i18n';
import { createBattlefield } from '../render/battlefield';
import { hostBattlefield, type BattlefieldHost } from '../render/battlefieldHost';
import { battlefieldTransform } from '../render/geometry';
import { SlotMenu } from './SlotMenu';
import { SlotSiteBubble } from './SlotSiteBubble';

/**
 * Hosts the PixiJS canvas (the renderer owns everything inside its container)
 * and the HTML overlays positioned over it: the Slot menu and the Slot Site bubble.
 */
export function Battlefield({ controller }: { controller: GameController }) {
  const container = useRef<HTMLDivElement>(null);
  const host = useRef<BattlefieldHost | null>(null);
  /** Why the battlefield cannot be drawn (the browser's message), or null. */
  const [problem, setProblem] = useState<string | null>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });

  useEffect(() => {
    const element = container.current;
    if (!element) return;
    const hosted = hostBattlefield((onLost) => createBattlefield(element, controller, onLost), setProblem);
    host.current = hosted;
    return () => hosted.destroy();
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

  useEffect(() => {
    if (problem === null) return;
    // The browser may refuse graphics to a hidden page; coming back is worth another try.
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') host.current?.retry();
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, [problem]);

  const transform = battlefieldTransform(size.width, size.height, controller.run.config.battlefield.radius);
  return (
    <>
      <div class="battlefield-canvas" ref={container} />
      {problem !== null && (
        <div class="battlefield-problem" role="alert">
          <p>{t('battlefield.problem')}</p>
          <p class="battlefield-problem-detail">{problem}</p>
          <button type="button" onClick={() => host.current?.retry()}>
            {t('battlefield.retry')}
          </button>
        </div>
      )}
      <SlotSiteBubble controller={controller} transform={transform} />
      <SlotMenu controller={controller} transform={transform} area={size} canvasHost={container} />
    </>
  );
}
