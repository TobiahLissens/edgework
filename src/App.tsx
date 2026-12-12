import { HashRouter, Route, Routes } from 'react-router-dom';
import { SettingsProvider } from './lib/settings';
import { Layout } from './components/Layout';
import { Glossary } from './pages/Glossary';
import { ElementPage } from './pages/ElementPage';
import { Calculator } from './pages/Calculator';
import { Games } from './pages/Games';
import { Quiz } from './pages/Quiz';
import { Results } from './pages/Results';
import { Settings } from './pages/Settings';

// Hash routing works on any static host and inside a Capacitor shell without server rewrites.
export function App() {
  return (
    <SettingsProvider>
      <HashRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Glossary />} />
            <Route path="element/:id" element={<ElementPage />} />
            <Route path="calculator" element={<Calculator />} />
            <Route path="games" element={<Games />} />
            <Route path="play/:game" element={<Quiz />} />
            <Route path="results" element={<Results />} />
            <Route path="settings" element={<Settings />} />
            <Route path="*" element={<Glossary />} />
          </Route>
        </Routes>
      </HashRouter>
    </SettingsProvider>
  );
}
