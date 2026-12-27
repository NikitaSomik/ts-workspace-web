import '@fontsource-variable/inter';
import './styles/tokens.css';
import './styles/global.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app';
import { createApp } from './create-app';

const root = document.getElementById('root');
if (root === null) {
  throw new Error('index.html has no #root');
}

const { queryClient, router } = createApp();

createRoot(root).render(
  <StrictMode>
    <App queryClient={queryClient} router={router} />
  </StrictMode>,
);
