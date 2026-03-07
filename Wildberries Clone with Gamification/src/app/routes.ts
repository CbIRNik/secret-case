import { createBrowserRouter } from 'react-router';
import { Root } from './pages/Root';
import { HomePage } from './pages/HomePage';
import { CasesPage } from './pages/CasesPage';
import { CatalogPage } from './pages/CatalogPage';

export const router = createBrowserRouter([
  {
    path: '/',
    Component: Root,
    children: [
      { index: true, Component: HomePage },
      { path: 'cases', Component: CasesPage },
      { path: 'catalog', Component: CatalogPage },
      { path: '*', Component: HomePage },
    ],
  },
]);
