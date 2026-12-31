import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter } from 'react-router';
import App from './App';
import { applyTheme, getThemeChoice, watchSystemTheme } from './lib/theme';
import './index.css';

applyTheme(getThemeChoice());
watchSystemTheme();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <HashRouter>
      <App />
    </HashRouter>
  </StrictMode>,
);
