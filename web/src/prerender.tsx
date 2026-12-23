import { StrictMode, Suspense } from 'react';
import { renderToString } from 'react-dom/server';
import { StoreProvider } from './lib/store.tsx';
import { Home } from './pages/Home.tsx';
import { Page } from './ui/Frame.tsx';

/** The home page as plain HTML, so it can be read before the app has downloaded. */
export const home = () => renderToString(<StrictMode><StoreProvider><Suspense fallback={null}><Page page="home" photo footer><Home /></Page></Suspense></StoreProvider></StrictMode>);
