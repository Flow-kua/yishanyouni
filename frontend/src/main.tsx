import { hydrateAppearance } from './features/avatar/LiukanshanAvatar';
import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './pages/App';
import './style.css';

void hydrateAppearance().catch(() => {}).finally(() => ReactDOM.createRoot(document.getElementById('root')!).render(<React.StrictMode><App /></React.StrictMode>));
