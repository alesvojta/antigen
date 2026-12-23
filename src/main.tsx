import { render } from 'preact';
import { config } from './data/config';
import { AudioEngine, attachAudio, unlockAudioOnGesture } from './audio';
import { GameController } from './game/controller';
import { startOfflineClock } from './game/offlineClock';
import { browserScreenWakeLock } from './game/screenWakeLock';
import { setLanguage, setNumberNotation } from './i18n';
import { SaveStore, browserStorage, parseImport } from './save';
import { App } from './ui/App';
import { preventDoubleTapZoom } from './ui/doubleTapZoom';
import { disableRightButton } from './ui/rightButton';
import './ui/styles.css';

const root = document.getElementById('app');
if (!root) throw new Error('Missing #app element');

disableRightButton();
preventDoubleTapZoom();

const save = new SaveStore(browserStorage);
const { status } = save.load();
if (status === 'corrupt') console.warn('Antigen: the save could not be read; starting fresh (backup kept in localStorage).');
if (status === 'unavailable') console.warn('Antigen: localStorage is unavailable; progress will not be saved.');
if (save.data.language) setLanguage(save.data.language);
setNumberNotation(save.data.numberNotation);

const controller = new GameController({
  config,
  progress: save.data.progress,
  onProgressChange: (progress) => save.update({ progress }),
  immunopedia: save.data.immunopedia,
  onImmunopediaChange: (immunopedia) => save.update({ immunopedia }),
  nudgesDone: save.data.nudgesDone,
  onNudgesDoneChange: (nudgesDone) => save.update({ nudgesDone }),
});
// A returning player starts in the Memory Tree to spend their Memory; the next Run waits behind it and New Run starts it.
const returning = save.data.progress.bestWave > 0;
if (returning) controller.prepareNextRun();
// Sound reads the Run each frame like the renderer; the browser lets it play only after the first gesture.
const audio = new AudioEngine(save.data.audio);
attachAudio(controller, audio);
unlockAudioOnGesture(audio);
controller.start();
// The screen stays awake while a Run is being played.
const wakeLock = browserScreenWakeLock();
if (wakeLock) {
  const updateWakeLock = () => wakeLock.setWanted(controller.run.runEnd === null && !controller.paused);
  updateWakeLock();
  controller.subscribe(updateWakeLock);
}
// Offline Gain: the wall clock lives here, outside src/sim (docs/design/offline-gain.md: Čas).
startOfflineClock({
  now: () => Date.now(),
  lastSeenAt: save.data.lastSeenAt,
  saveLastSeenAt: (lastSeenAt) => save.update({ lastSeenAt }),
  onAway: (awaySeconds) => controller.applyOfflineGain(awaySeconds),
});
render(
  <App
    controller={controller}
    initialScreen={returning ? 'memoryTree' : 'run'}
    onLanguageChange={(language) => save.update({ language })}
    initialCollapsedPanelSections={save.data.collapsedPanelSections}
    onCollapsedPanelSectionsChange={(collapsedPanelSections) => save.update({ collapsedPanelSections })}
    initialFloatingWindows={save.data.floatingWindows}
    onFloatingWindowsChange={(floatingWindows) => save.update({ floatingWindows })}
    initialAudio={save.data.audio}
    onAudioChange={(settings) => {
      audio.setSettings(settings);
      save.update({ audio: settings });
    }}
    onNumberNotationChange={(numberNotation) => save.update({ numberNotation })}
    saveBackup={{
      exportSave: () => save.exportSave(),
      parseImport: (text) => parseImport(text),
      // The store now holds the imported save, so the last seen write on unload keeps it; the reload starts from it.
      applyImport: (data) => {
        if (!save.importSave(data, Date.now())) return false;
        location.reload();
        return true;
      },
    }}
  />,
  root,
);
