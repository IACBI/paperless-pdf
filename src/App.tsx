import { Suspense, lazy, type ComponentType, type LazyExoticComponent } from 'react';
import { Route, Routes } from 'react-router';
import Layout from './components/Layout';
import Home from './pages/Home';
import NotFound from './pages/NotFound';
import Spinner from './components/Spinner';
import { TOOLS, type ToolId } from './tools/registry';

// Tools are code-split so each heavy library (pdf-lib, pdf.js, tesseract.js)
// loads only when its tool is opened — keeping the initial bundle small.
const VIEWS: Record<ToolId, LazyExoticComponent<ComponentType>> = {
  merge: lazy(() => import('./tools/merge/MergeTool')),
  split: lazy(() => import('./tools/split/SplitTool')),
  rotate: lazy(() => import('./tools/rotate/RotateTool')),
  compress: lazy(() => import('./tools/compress/CompressTool')),
  ocr: lazy(() => import('./tools/ocr/OcrTool')),
  'images-to-pdf': lazy(() => import('./tools/images/ImagesToPdfTool')),
  'pdf-to-png': lazy(() => import('./tools/pdftopng/PdfToPngTool')),
};

function ToolFallback() {
  return (
    <p role="status" className="flex items-center justify-center gap-3 py-20 text-muted">
      <Spinner className="h-5 w-5 text-accent" />
      Loading tool…
    </p>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Layout />}>
        <Route index element={<Home />} />
        {TOOLS.map(({ id, path }) => {
          const View = VIEWS[id];
          return (
            <Route
              key={id}
              path={path}
              element={
                <Suspense fallback={<ToolFallback />}>
                  <View />
                </Suspense>
              }
            />
          );
        })}
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
