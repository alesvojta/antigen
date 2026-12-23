import { useEffect, useRef } from 'preact/hooks';
import type { GameController } from '../game/controller';
import { formatNumber, t, type Language, type NumberNotation, type TranslationKey } from '../i18n';
import type { AudioSettings, FloatingWindows } from '../save';
import { AudioControls } from './AudioControls';
import { anyWindowMoved, availableFloatingWindows, resetWindowPlacements } from './settingsView';

const languages: readonly Language[] = ['en', 'cs'];
const numberNotations = [
  { notation: 'suffix', labelKey: 'controls.notationSuffix' },
  { notation: 'scientific', labelKey: 'controls.notationScientific' },
] as const satisfies readonly { notation: NumberNotation; labelKey: TranslationKey }[];
/** Shown on the notation buttons: "1.2K" / "1.2e3". */
const NOTATION_SAMPLE = 1200;

/**
 * The settings (docs/design/accessibility.md): a card in the middle of the
 * dimmed battlefield, like the Welcome back card, over the Run or the Memory
 * Tree. The controller pauses the Run while it is open. Closed by its button,
 * the gear, Escape (App) or a press on the dimmed battlefield.
 */
export function SettingsDialog({
  controller,
  audio,
  onAudioChange,
  language,
  onLanguageChange,
  numberNotation,
  onNumberNotationChange,
  floatingWindows,
  onFloatingWindowsChange,
}: {
  controller: GameController;
  audio: AudioSettings;
  onAudioChange: (settings: AudioSettings) => void;
  language: Language;
  onLanguageChange: (language: Language) => void;
  numberNotation: NumberNotation;
  onNumberNotationChange: (notation: NumberNotation) => void;
  floatingWindows: FloatingWindows;
  onFloatingWindowsChange: (windows: FloatingWindows) => void;
}) {
  const closeButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const opener = document.activeElement;
    closeButton.current?.focus({ preventScroll: true });
    return () => {
      if (opener instanceof HTMLElement) opener.focus({ preventScroll: true });
    };
  }, []);

  return (
    <div
      class="dialog-area"
      onPointerDown={(event) => event.stopPropagation()}
      onClick={(event) => {
        if (event.target === event.currentTarget) controller.closeSettings();
      }}
    >
      <section id="settings" class="settings" role="dialog" aria-modal="true" aria-labelledby="settings-title">
        <h2 id="settings-title">{t('controls.settings')}</h2>
        <div class="settings-rows">
          <div class="setting">
            <span class="setting-label" aria-hidden="true">{t('controls.sound')}</span>
            <AudioControls settings={audio} onChange={onAudioChange} />
          </div>
          <div class="setting">
            <span class="setting-label" aria-hidden="true">{t('controls.language')}</span>
            <div class="toggle-group" role="group" aria-label={t('controls.language')}>
              {languages.map((code) => (
                <button key={code} type="button" aria-pressed={language === code} onClick={() => onLanguageChange(code)}>
                  {code.toUpperCase()}
                </button>
              ))}
            </div>
          </div>
          <div class="setting">
            <span class="setting-label" aria-hidden="true">{t('controls.numberNotation')}</span>
            {/* Sample 1200 in each notation, with the language's decimal separator (docs/design/accessibility.md). */}
            <div class="toggle-group notation-toggle" role="group" aria-label={t('controls.numberNotation')}>
              {numberNotations.map(({ notation, labelKey }) => (
                <button
                  key={notation}
                  type="button"
                  aria-pressed={numberNotation === notation}
                  aria-label={t(labelKey)}
                  title={t(labelKey)}
                  onClick={() => onNumberNotationChange(notation)}
                >
                  {formatNumber(NOTATION_SAMPLE, language, notation)}
                </button>
              ))}
            </div>
          </div>
          {availableFloatingWindows(controller.run).map((id) => (
            <label key={id} class="setting setting-checkbox">
              <span class="setting-label">{t(`controls.floatingWindows.${id}`)}</span>
              <input
                type="checkbox"
                checked={floatingWindows[id].visible}
                onChange={(event) => onFloatingWindowsChange({ ...floatingWindows, [id]: { ...floatingWindows[id], visible: event.currentTarget.checked } })}
              />
            </label>
          ))}
          <div class="setting">
            <span class="setting-label" aria-hidden="true">{t('controls.windowPositions')}</span>
            <button
              type="button"
              disabled={!anyWindowMoved(floatingWindows)}
              aria-label={t('controls.resetWindowPositionsLabel')}
              onClick={() => onFloatingWindowsChange(resetWindowPlacements(floatingWindows))}
            >
              {t('controls.resetWindowPositions')}
            </button>
          </div>
        </div>
        <button type="button" class="primary" ref={closeButton} onClick={() => controller.closeSettings()}>
          {t('controls.closeSettings')}
        </button>
      </section>
    </div>
  );
}
