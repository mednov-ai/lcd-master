import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router/dom';
import { router } from './app/router';
import './ui/base.css';
import './ui/controls.css';
import './ui/motion.css';

const container = document.getElementById('root');
if (!container) throw new Error('root element is missing in index.html');

createRoot(container).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
