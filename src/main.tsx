import { createRoot } from 'react-dom/client';
import { App } from './App';
import { bridge } from './bridge';
import { useStore } from './store';
import './styles.css';

if (import.meta.env.DEV) Object.assign(window, { hollis: { bridge, store: useStore } });

createRoot(document.getElementById('root')!).render(<App />);
