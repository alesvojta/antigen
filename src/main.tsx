import { render } from 'preact';
import { config } from './data/config';
import { GameController } from './game/controller';
import { App } from './ui/App';
import './ui/styles.css';

const root = document.getElementById('app');
if (!root) throw new Error('Missing #app element');

const controller = new GameController({ config });
controller.start();
render(<App controller={controller} />, root);
