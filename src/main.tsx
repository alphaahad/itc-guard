import React from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';
import Cover from './pages/Cover';
import Tool from './pages/Tool';
import Deck from './pages/Deck';
import Writeup from './pages/Writeup';

const path = window.location.pathname.replace(/\/+$/, '') || '/';
const Page = path === '/app' ? Tool : path === '/deck' ? Deck : path === '/writeup' ? Writeup : Cover;

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <Page />
  </React.StrictMode>,
);
