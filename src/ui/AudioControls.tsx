import { formatNumber, getLanguage, t } from '../i18n';
import type { AudioSettings } from '../save';

export interface AudioControlsProps {
  readonly settings: AudioSettings;
  readonly onChange: (settings: AudioSettings) => void;
}

/** Mute toggle and volume slider (docs/design/audio.md: Ovládání). */
export function AudioControls({ settings, onChange }: AudioControlsProps) {
  const { muted, volume } = settings;
  const silent = muted || volume === 0;
  const percent = Math.round(volume * 100);
  return (
    <div class="audio-controls" role="group" aria-label={t('controls.sound')}>
      <button
        type="button"
        class="audio-mute"
        aria-pressed={muted}
        aria-label={t('controls.mute')}
        title={muted ? t('controls.unmute') : t('controls.mute')}
        onClick={() => onChange({ ...settings, muted: !muted })}
      >
        <SpeakerIcon silent={silent} />
      </button>
      <input
        type="range"
        min={0}
        max={100}
        step={5}
        value={percent}
        aria-label={t('controls.volume')}
        aria-valuetext={t('controls.volumeValue', { percent: formatNumber(percent, getLanguage()) })}
        title={t('controls.volumeValue', { percent: formatNumber(percent, getLanguage()) })}
        onInput={(event) => onChange({ muted: false, volume: Number(event.currentTarget.value) / 100 })}
      />
    </div>
  );
}

function SpeakerIcon({ silent }: { readonly silent: boolean }) {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">
      <path d="M2.5 6h2.5l3.5-3v10l-3.5-3h-2.5z" fill="currentColor" />
      {silent ? (
        <path d="M11 6l3.5 4M14.5 6l-3.5 4" />
      ) : (
        <>
          <path d="M11 5.8a3 3 0 0 1 0 4.4" />
          <path d="M12.8 4a5.5 5.5 0 0 1 0 8" />
        </>
      )}
    </svg>
  );
}
