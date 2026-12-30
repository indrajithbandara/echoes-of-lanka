import '@fontsource/noto-sans-sinhala/400.css';
import '@fontsource/noto-sans-sinhala/600.css';
import '@fontsource/noto-sans-sinhala/700.css';
import '@fontsource/noto-serif-sinhala/700.css';
import './styles/main.css';
import { GameApp } from './core/GameApp';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement | null;
const uiRoot = document.getElementById('ui-root');

if (canvas && uiRoot) {
  const app = new GameApp(canvas, uiRoot);
  app.init();

  // Prevent accidental pinch-zoom gestures on older mobile browsers
  document.addEventListener(
    'gesturestart',
    (e) => {
      e.preventDefault();
    },
    { passive: false },
  );

  window.addEventListener('beforeunload', () => {
    app.dispose();
  });
}
