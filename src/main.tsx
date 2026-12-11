import React from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';
import Tool from './pages/Tool';
import Deck from './pages/Deck';
import Writeup from './pages/Writeup';

const path = window.location.pathname.replace(/\/+$/, '');
const Page = path === '/deck' ? Deck : path === '/writeup' ? Writeup : Tool;

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <Page />
  </React.StrictMode>,
);
