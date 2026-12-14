import { createRoot } from 'react-dom/client';
import '@fontsource-variable/cairo';
import '@fontsource-variable/inter';
import './index.css';
import './learn/learn.css';
import './clinic/style.css';

async function start() {
  const { default: App } =
    import.meta.env.MODE === 'practice' ? await import('./learn/PracticeApp') : await import('./App');
  createRoot(document.getElementById('root')!).render(<App />);
}
void start();
