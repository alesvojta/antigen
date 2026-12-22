import { useEffect, useState } from 'preact/hooks';
import type { GameController, GameSpeed } from '../game/controller';
import { formatNumber, getLanguage, getNumberNotation, setLanguage, setNumberNotation, t, type Language, type NumberNotation, type TranslationKey } from '../i18n';
import {
  defaultAudioSettings,
  defaultCollapsedPanelSections,
  type AudioSettings,
  defaultFloatingWindows,
  type CollapsedPanelSections,
  type FloatingWindowId,
  type FloatingWindows,
  type FloatingWindowState,
  type PanelSectionId,
} from '../save';
import { AbilityBar } from './AbilityBar';
import { abilityForKey } from './abilityBarView';
import { AudioControls } from './AudioControls';
import { Battlefield } from './Battlefield';
import { BattlefieldHud } from './BattlefieldHud';
import { formatClock, formatLymphNodeHp } from './format';
import { ImmuneCellPanel } from './ImmuneCellPanel';
import { ImmunopediaButton } from './ImmunopediaButton';
import { ImmunopediaScreen } from './ImmunopediaScreen';
import { isImmunopediaKey } from './immunopediaView';
import { MemoryTreeScreen } from './MemoryTreeScreen';
import type { SaveBackup } from './SaveBackupSection';
import { Notice, NOTICE_DURATION_MS, type NoticeContent } from './Notice';
import { NudgeLine } from './NudgeLine';
import { DamageWindow } from './DamageWindow';
import { PathogenLegendWindow } from './PathogenLegendWindow';
import { DamageTypeIcon, MutationNoticeDetail, ResistanceSection } from './ResistanceIndicators';
import { runNotice, type RunNotice } from './bossView';
import { RunEndOverlay } from './RunEndOverlay';
import { RunUpgradeList } from './RunUpgradeList';
import { useGameUpdates } from './useGame';
import { WelcomeBackCard } from './WelcomeBackCard';

const speeds: readonly GameSpeed[] = [1, 2];
/** The Boss Wave notice carries the boss's traits and the Wave's Mutation, so it stays longer. */
const BOSS_WAVE_NOTICE_DURATION_MS = 5000;
const languages: readonly Language[] = ['en', 'cs'];
const numberNotations = [
  { notation: 'suffix', labelKey: 'controls.notationSuffix' },
  { notation: 'scientific', labelKey: 'controls.notationScientific' },
] as const satisfies readonly { notation: NumberNotation; labelKey: TranslationKey }[];
/** Shown on the notation buttons: "1.2K" / "1.2e3". */
const NOTATION_SAMPLE = 1200;

/** `run`: playing (or the Run End summary); `memoryTree`: between Runs, spending Memory. */
export type Screen = 'run' | 'memoryTree';

export interface AppProps {
  readonly controller: GameController;
  readonly initialScreen?: Screen;
  /** Called after the player picks a language (to save it). */
  readonly onLanguageChange?: (language: Language) => void;
  /** Which panel sections start collapsed (saved UI preference). */
  readonly initialCollapsedPanelSections?: CollapsedPanelSections;
  /** Called after the player collapses or expands a panel section (to save it). */
  readonly onCollapsedPanelSectionsChange?: (sections: CollapsedPanelSections) => void;
  /** Where the floating windows start and whether they are collapsed (saved UI preference). */
  readonly initialFloatingWindows?: FloatingWindows;
  /** Called after the player moves, collapses or expands a floating window (to save it). */
  readonly onFloatingWindowsChange?: (windows: FloatingWindows) => void;
  /** Sound volume and mute at start (saved UI preference). */
  readonly initialAudio?: AudioSettings;
  /** Called after the player changes the volume or mute (to apply and save it). */
  readonly onAudioChange?: (settings: AudioSettings) => void;
  /** Called after the player switches the number notation (to save it). */
  readonly onNumberNotationChange?: (notation: NumberNotation) => void;
  /** Save export and import on the Memory Tree screen. */
  readonly saveBackup?: SaveBackup;
}

export function App({
  controller,
  initialScreen = 'run',
  onLanguageChange,
  initialCollapsedPanelSections = defaultCollapsedPanelSections,
  onCollapsedPanelSectionsChange,
  initialFloatingWindows = defaultFloatingWindows,
  onFloatingWindowsChange,
  initialAudio = defaultAudioSettings,
  onAudioChange,
  onNumberNotationChange,
  saveBackup,
}: AppProps) {
  useGameUpdates(controller);
  const [language, setLanguageState] = useState(getLanguage());
  const [screen, setScreen] = useState<Screen>(initialScreen);
  const [collapsedSections, setCollapsedSections] = useState(initialCollapsedPanelSections);
  const [floatingWindows, setFloatingWindows] = useState(initialFloatingWindows);
  const [audio, setAudio] = useState(initialAudio);
  const [numberNotation, setNumberNotationState] = useState(getNumberNotation());
  const [settingsOpen, setSettingsOpen] = useState(false);
  useKeyboardShortcuts(controller, screen === 'run');
  useImmunopediaShortcuts(controller);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const changeLanguage = (next: Language) => {
    setLanguage(next);
    setLanguageState(next);
    onLanguageChange?.(next);
  };

  const changeNumberNotation = (next: NumberNotation) => {
    setNumberNotation(next);
    setNumberNotationState(next);
    onNumberNotationChange?.(next);
  };

  const setSectionCollapsed = (id: PanelSectionId) => (collapsed: boolean) => {
    const next = { ...collapsedSections, [id]: collapsed };
    setCollapsedSections(next);
    onCollapsedPanelSectionsChange?.(next);
  };

  const setWindowState = (id: FloatingWindowId) => (state: FloatingWindowState) => {
    const next = { ...floatingWindows, [id]: state };
    setFloatingWindows(next);
    onFloatingWindowsChange?.(next);
  };

  const changeAudio = (next: AudioSettings) => {
    setAudio(next);
    onAudioChange?.(next);
  };

  // The next Run waits behind the Memory Tree, so Adaptations bought there show in the panel at once.
  const openMemoryTree = () => {
    controller.prepareNextRun();
    setScreen('memoryTree');
  };

  const startNewRun = () => {
    controller.newRun();
    setScreen('run');
  };

  const run = controller.run;
  const { lymphNode } = run;
  const { progress } = controller;
  // Run controls are inactive after Run End and while the Memory Tree or the Immunopedia is open.
  const ended = run.runEnd !== null || screen !== 'run' || controller.immunopediaOpen;
  // Progressive reveal: speeds appear only once Acceleration unlocks more than 1×.
  const unlockedSpeeds = speeds.filter((speed) => speed <= controller.maxSpeed);
  // Memory appears after the first Run End.
  const showMemory = progress.bestWave > 0 || progress.memory > 0;
  const latestNotice = runNotice(run, progress.adaptations);
  const notice = latestNotice && noticeContent(latestNotice);

  return (
    <div class="layout">
      <main class="battlefield">
        <Battlefield controller={controller} />
        {/* Floating windows during play only; the Run End summary and Memory Tree cover the battlefield. */}
        {screen === 'run' && !run.runEnd && (
          <>
            <PathogenLegendWindow run={run} state={floatingWindows.pathogenLegend} onStateChange={setWindowState('pathogenLegend')} />
            <DamageWindow run={run} state={floatingWindows.damage} onStateChange={setWindowState('damage')} />
          </>
        )}
        {screen === 'run' && <AbilityBar controller={controller} />}
        {/* Above the Ability Bar; the controller hides it after Run End and under the Immunopedia and the Welcome back card. */}
        {screen === 'run' && <NudgeLine controller={controller} />}
        {/* Top centre: the HUD (with the Paused badge; floating windows keep out of it) and the notices below it, over the floating windows. */}
        {screen === 'run' && !run.runEnd && (
          <div class="battlefield-top">
            <BattlefieldHud run={run} paused={controller.paused && !controller.immunopediaOpen} />
            <Notice
              notice={notice}
              durationMs={latestNotice?.kind === 'bossWave' ? BOSS_WAVE_NOTICE_DURATION_MS : NOTICE_DURATION_MS}
              paused={controller.paused}
            />
          </div>
        )}
        {screen === 'run' && <RunEndOverlay controller={controller} onContinue={openMemoryTree} />}
        {screen === 'memoryTree' && <MemoryTreeScreen controller={controller} onNewRun={startNewRun} saveBackup={saveBackup} />}
        {/* Top right of the battlefield, clear of the Pathogen legend (top left), the HUD and notices (top centre) and the Ability Bar (bottom). */}
        {/* The notice about new Entries only over the Run: on the Memory Tree it would cover the Memory balance. */}
        <ImmunopediaButton controller={controller} notice={screen === 'run' && !controller.immunopediaOpen} />
        {controller.immunopediaOpen && <ImmunopediaScreen controller={controller} />}
        <WelcomeBackCard controller={controller} />
      </main>
      <aside class="panel">
        <header class="panel-header">
          <div class="panel-title-row">
            <h1>{t('game.title')}</h1>
            <button
              type="button"
              class="settings-toggle"
              aria-expanded={settingsOpen}
              aria-controls="panel-settings"
              aria-label={t('controls.settings')}
              title={t('controls.settings')}
              onClick={() => setSettingsOpen((open) => !open)}
            >
              <GearIcon />
            </button>
          </div>
          {/* Sound, language and number notation under the title, hidden until the gear is pressed (not saved). */}
          <div id="panel-settings" class="panel-settings" hidden={!settingsOpen}>
            <div class="panel-setting">
              <span class="panel-setting-label" aria-hidden="true">{t('controls.sound')}</span>
              <AudioControls settings={audio} onChange={changeAudio} />
            </div>
            <div class="panel-setting">
              <span class="panel-setting-label" aria-hidden="true">{t('controls.language')}</span>
              <div class="toggle-group" role="group" aria-label={t('controls.language')}>
                {languages.map((code) => (
                  <button
                    key={code}
                    type="button"
                    aria-pressed={language === code}
                    onClick={() => changeLanguage(code)}
                  >
                    {code.toUpperCase()}
                  </button>
                ))}
              </div>
            </div>
            <div class="panel-setting">
              <span class="panel-setting-label" aria-hidden="true">{t('controls.numberNotation')}</span>
              {/* Sample 1200 in each notation, with the language's decimal separator (docs/design/accessibility.md). */}
              <div class="toggle-group notation-toggle" role="group" aria-label={t('controls.numberNotation')}>
                {numberNotations.map(({ notation, labelKey }) => (
                  <button
                    key={notation}
                    type="button"
                    aria-pressed={numberNotation === notation}
                    aria-label={t(labelKey)}
                    title={t(labelKey)}
                    onClick={() => changeNumberNotation(notation)}
                  >
                    {formatNumber(NOTATION_SAMPLE, language, notation)}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </header>

        <dl class="hud">
          <dt>{t('hud.waveLabel')}</dt>
          <dd>{formatNumber(run.wave, language)}</dd>
          <dt>{t('hud.atp')}</dt>
          {/* Rounded down: Run Upgrade costs are whole ATP, so "6 ATP" shown means a 6 ATP cost is affordable. */}
          <dd>{formatNumber(Math.floor(run.atp), language)}</dd>
          {showMemory && (
            <>
              <dt>{t('hud.memory')}</dt>
              <dd>{formatNumber(progress.memory, language)}</dd>
            </>
          )}
          <dt>{t('hud.lymphNodeHp')}</dt>
          <dd>
            {formatLymphNodeHp(lymphNode.hp, lymphNode.maxHp)}
            <meter min={0} max={lymphNode.maxHp} low={lymphNode.maxHp * 0.3} high={lymphNode.maxHp * 0.6} optimum={lymphNode.maxHp} value={lymphNode.hp} />
          </dd>
          <dt>{t('hud.elapsed')}</dt>
          <dd>{formatClock(run.elapsedSeconds)}</dd>
        </dl>

        <div class="controls">
          <button type="button" disabled={ended} onClick={() => controller.togglePause()} title={t('controls.pauseHint')}>
            {controller.paused ? t('controls.resume') : t('controls.pause')}
          </button>
          {unlockedSpeeds.length > 1 && (
            <div class="toggle-group" role="group" aria-label={t('controls.speedLabel')}>
              {unlockedSpeeds.map((speed) => (
                <button
                  key={speed}
                  type="button"
                  disabled={ended}
                  aria-pressed={controller.speed === speed}
                  onClick={() => controller.setSpeed(speed)}
                >
                  {t('controls.speed', { speed })}
                </button>
              ))}
            </div>
          )}
        </div>

        <ResistanceSection run={run} />

        <RunUpgradeList
          controller={controller}
          disabled={ended}
          collapsed={collapsedSections.runUpgrades}
          onCollapsedChange={setSectionCollapsed('runUpgrades')}
        />

        <ImmuneCellPanel
          controller={controller}
          disabled={ended}
          collapsed={collapsedSections.immuneCells}
          onCollapsedChange={setSectionCollapsed('immuneCells')}
        />

        {/* Progressive reveal: no Contraction in the first Run, before the player knows what Memory is. */}
        {progress.runsCompleted >= 1 && (
          <button type="button" class="contraction" disabled={ended} onClick={() => controller.contract()} title={t('controls.contractionHint')}>
            {t('controls.contraction')}
          </button>
        )}
      </aside>
    </div>
  );
}

/**
 * Space toggles pause while a Run is on screen. Handled on keydown; keyup is
 * swallowed so a focused button isn't also clicked. Keys 1, 2, 3 cast the
 * Abilities (also while paused), but not while typing into a field.
 */
function useKeyboardShortcuts(controller: GameController, enabled: boolean): void {
  useEffect(() => {
    if (!enabled) return;
    const isSpace = (event: KeyboardEvent) => event.code === 'Space';
    const onKeyDown = (event: KeyboardEvent) => {
      // The open Immunopedia pauses the Run; its keys are its own.
      if (controller.immunopediaOpen) return;
      const abilityId = abilityForKey({ ...pickModifiers(event), code: event.code, typing: isTextField(event.target) });
      if (abilityId) {
        if (!event.repeat && !controller.run.runEnd) controller.castAbility(abilityId);
        return;
      }
      if (!isSpace(event)) return;
      event.preventDefault();
      if (!event.repeat && !controller.run.runEnd) controller.togglePause();
    };
    const onKeyUp = (event: KeyboardEvent) => {
      if (isSpace(event)) event.preventDefault();
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [controller, enabled]);
}

/**
 * I opens and closes the Immunopedia (on the Run and the Memory Tree), Escape
 * closes it; not while typing into a field or with a modifier.
 */
function useImmunopediaShortcuts(controller: GameController): void {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.repeat) return;
      const open = controller.immunopediaOpen;
      if (open && event.key === 'Escape') {
        event.preventDefault();
        controller.closeImmunopedia();
        return;
      }
      if (!isImmunopediaKey({ ...pickModifiers(event), code: event.code, typing: isTextField(event.target) })) return;
      if (controller.offlineGain) return;
      event.preventDefault();
      if (open) controller.closeImmunopedia();
      else controller.openImmunopedia();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [controller]);
}

const pickModifiers = ({ ctrlKey, altKey, metaKey, shiftKey }: KeyboardEvent) => ({ ctrlKey, altKey, metaKey, shiftKey });

/** Whether keys go into a text field (e.g. the save import), not to the game. */
function isTextField(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement || target instanceof HTMLInputElement;
}

/** The Run's latest notice as `Notice` content; a Boss Wave shows its Mutation under the boss's traits. */
function noticeContent(notice: RunNotice): NoticeContent {
  switch (notice.kind) {
    case 'mutation':
      return { id: notice.id, title: notice.title, detail: <MutationNoticeDetail text={notice.mutation} /> };
    case 'bossDefeat':
      return { id: notice.id, title: notice.title, detail: notice.detail };
    case 'vaccination':
      return {
        id: notice.id,
        title: notice.title,
        detail: (
          <span class="vaccination-notice-detail">
            <DamageTypeIcon damageType={notice.damageType} />
            {notice.detail}
          </span>
        ),
      };
    case 'bossWave':
      return {
        id: notice.id,
        title: notice.title,
        detail: (
          <>
            <div class="boss-traits">{notice.detail}</div>
            {notice.mutation && (
              <div class="boss-wave-mutation">
                <div class="notice-title">{notice.mutation.title}</div>
                <MutationNoticeDetail text={notice.mutation} />
              </div>
            )}
          </>
        ),
      };
  }
}

/** The settings button's gear. */
function GearIcon() {
  return (
    <svg viewBox="-0.5 -0.5 17 17" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round">
      <path d="M13.1 6.4L15.1 6.6L15.1 9.4L13.1 9.6L12.7 10.5L14.0 12.0L12.0 14.0L10.5 12.7L9.6 13.1L9.4 15.1L6.6 15.1L6.4 13.1L5.5 12.7L4.0 14.0L2.0 12.0L3.3 10.5L2.9 9.6L0.9 9.4L0.9 6.6L2.9 6.4L3.3 5.5L2.0 4.0L4.0 2.0L5.5 3.3L6.4 2.9L6.6 0.9L9.4 0.9L9.6 2.9L10.5 3.3L12.0 2.0L14.0 4.0L12.7 5.5Z" />
      <circle cx="8" cy="8" r="2.1" />
    </svg>
  );
}
