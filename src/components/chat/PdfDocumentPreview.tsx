'use dom';

import { useEffect, useRef, useState } from 'react';
import type { PDFDocumentProxy } from 'pdfjs-dist';

// A DOM component runs in a local WebView on native and directly in the browser on Web.
// Both the parser and its worker handler are bundled: no CDN or document upload.
let engine: Promise<typeof import('pdfjs-dist/legacy/build/pdf.mjs')> | undefined;
function loadEngine() {
  engine ??= Promise.all([
    import('pdfjs-dist/legacy/build/pdf.mjs'),
    import('pdfjs-dist/legacy/build/pdf.worker.mjs'),
  ]).then(([pdf, worker]) => {
    // Use PDF.js's in-process worker handler; WebViews need no external worker URL.
    (globalThis as typeof globalThis & { pdfjsWorker?: unknown }).pdfjsWorker = worker;
    return pdf;
  });
  return engine.catch(error => { engine = undefined; throw error; });
}

export default function PdfDocumentPreview({ dataUrl, navy, dom: _dom }: {
  dataUrl: string;
  navy: string;
  dom?: import('expo/dom').DOMProps;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const container = useRef<HTMLDivElement>(null);
  const zoomScroll = useRef<{ left: number; top: number } | null>(null);
  const [document, setDocument] = useState<PDFDocumentProxy | null>(null);
  const [page, setPage] = useState(1);
  const [zoom, setZoom] = useState(1);
  const [available, setAvailable] = useState({ width: 0, height: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let disposed = false;
    let passwordProtected = false;
    let task: ReturnType<typeof import('pdfjs-dist')['getDocument']> | undefined;
    void loadEngine().then(async (pdf) => {
      if (disposed) return;
      setDocument(null);
      setPage(1);
      setZoom(1);
      setLoading(true);
      setError('');
      const raw = atob(dataUrl.slice(dataUrl.indexOf(',') + 1));
      const data = Uint8Array.from(raw, char => char.charCodeAt(0));
      task = pdf.getDocument({ data, useSystemFonts: true, useWasm: false });
      task.onPassword = () => {
        passwordProtected = true;
        if (!disposed) { setError('Diese PDF ist passwortgeschützt.'); setLoading(false); }
        void task?.destroy().catch(() => undefined);
      };
      const loaded = await task.promise;
      if (!disposed) setDocument(loaded);
    }).catch(() => {
      if (!disposed) { setError(passwordProtected ? 'Diese PDF ist passwortgeschützt.' : 'PDF konnte nicht angezeigt werden.'); setLoading(false); }
    });
    return () => { disposed = true; void task?.destroy().catch(() => undefined); };
  }, [dataUrl, retry]);

  useEffect(() => {
    const node = container.current;
    if (!node) return;
    const observer = new ResizeObserver(([entry]) => {
      const width = Math.max(0, Math.floor(entry.contentRect.width - 24));
      const height = Math.max(0, Math.floor(entry.contentRect.height));
      setAvailable(previous => previous.width === width && previous.height === height ? previous : { width, height });
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!document || !available.width || !available.height) return;
    let disposed = false;
    let render: ReturnType<Awaited<ReturnType<PDFDocumentProxy['getPage']>>['render']> | undefined;
    void document.getPage(page).then(async (pdfPage) => {
      if (disposed || !canvas.current) return;
      setLoading(true);
      setError('');
      const natural = pdfPage.getViewport({ scale: 1 });
      // Bound backing pixels even for very large pages and zoomed previews.
      const fitScale = Math.min(available.width / natural.width, available.height / natural.height);
      const cssScale = fitScale * zoom;
      const density = Math.min(window.devicePixelRatio || 1, 2);
      const scale = Math.min(cssScale * density, 4096 / Math.max(natural.width, natural.height));
      const viewport = pdfPage.getViewport({ scale });
      const target = canvas.current;
      target.width = Math.ceil(viewport.width);
      target.height = Math.ceil(viewport.height);
      target.style.width = `${Math.floor(natural.width * cssScale)}px`;
      target.style.height = `${Math.floor(natural.height * cssScale)}px`;
      if (container.current) {
        const scroll = zoomScroll.current;
        container.current.scrollTo({ top: scroll?.top ?? 0, left: scroll?.left ?? 0 });
        zoomScroll.current = null;
      }
      const context = target.getContext('2d');
      if (!context) throw new Error('Canvas unavailable');
      render = pdfPage.render({ canvas: target, canvasContext: context, viewport });
      await render.promise;
      if (!disposed) setLoading(false);
    }).catch(() => {
      if (!disposed) { setError('Seite konnte nicht angezeigt werden.'); setLoading(false); }
    });
    return () => { disposed = true; render?.cancel(); };
  }, [document, page, available.width, available.height, zoom]);

  useEffect(() => {
    const node = container.current;
    const target = canvas.current;
    if (!node || !target) return;
    let swipe: { x: number; y: number; time: number } | null = null;
    let pan: { x: number; y: number } | null = null;
    let pinch: { distance: number; width: number; height: number; x: number; y: number; zoom: number } | null = null;
    const distance = (touches: TouchList) => Math.hypot(touches[1].clientX - touches[0].clientX, touches[1].clientY - touches[0].clientY);
    const start = (event: TouchEvent) => {
      swipe = null;
      pan = null;
      if (!document || loading || error) return;
      if (event.touches.length === 2) {
        event.preventDefault();
        const rect = target.getBoundingClientRect();
        const x = (event.touches[0].clientX + event.touches[1].clientX) / 2;
        const y = (event.touches[0].clientY + event.touches[1].clientY) / 2;
        pinch = {
          distance: Math.max(1, distance(event.touches)),
          width: rect.width, height: rect.height,
          x: Math.max(0, Math.min(1, (x - rect.left) / rect.width)),
          y: Math.max(0, Math.min(1, (y - rect.top) / rect.height)),
          zoom,
        };
      } else if (event.touches.length === 1 && !pinch) {
        const touch = event.touches[0];
        if (zoom === 1) swipe = { x: touch.clientX, y: touch.clientY, time: Date.now() };
        else pan = { x: touch.clientX, y: touch.clientY };
      }
    };
    const move = (event: TouchEvent) => {
      if (pinch && event.touches.length === 2) {
        event.preventDefault();
        pinch.zoom = Math.max(1, Math.min(4, zoom * distance(event.touches) / pinch.distance));
        // Scale the existing bitmap during the gesture; redraw sharply on release.
        target.style.width = `${Math.floor(pinch.width * pinch.zoom / zoom)}px`;
        target.style.height = `${Math.floor(pinch.height * pinch.zoom / zoom)}px`;
        const bounds = node.getBoundingClientRect();
        const x = (event.touches[0].clientX + event.touches[1].clientX) / 2 - bounds.left;
        const y = (event.touches[0].clientY + event.touches[1].clientY) / 2 - bounds.top;
        node.scrollLeft = target.offsetLeft + pinch.x * target.clientWidth - x;
        node.scrollTop = target.offsetTop + pinch.y * target.clientHeight - y;
      } else if (pan && event.touches.length === 1) {
        event.preventDefault();
        const touch = event.touches[0];
        node.scrollLeft += pan.x - touch.clientX;
        node.scrollTop += pan.y - touch.clientY;
        pan = { x: touch.clientX, y: touch.clientY };
      } else if (event.touches.length !== 1) swipe = null;
    };
    const end = (event: TouchEvent) => {
      if (pinch) {
        if (event.touches.length >= 2) return;
        const nextZoom = Math.abs(pinch.zoom - 1) < 0.02 ? 1 : pinch.zoom;
        zoomScroll.current = nextZoom === 1 ? { left: 0, top: 0 } : { left: node.scrollLeft, top: node.scrollTop };
        setZoom(nextZoom);
        pinch = null;
        swipe = null;
        pan = null;
        return;
      }
      const first = swipe;
      swipe = null;
      pan = null;
      if (!first || event.touches.length || event.changedTouches.length !== 1 || !document || loading || error) return;
      const dx = event.changedTouches[0].clientX - first.x;
      const dy = event.changedTouches[0].clientY - first.y;
      if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy) * 1.5 || Date.now() - first.time > 1000) return;
      const next = Math.max(1, Math.min(document.numPages, page + (dx < 0 ? 1 : -1)));
      if (next !== page) { setLoading(true); setPage(next); }
    };
    const cancel = () => {
      if (pinch) {
        target.style.width = `${Math.floor(pinch.width)}px`;
        target.style.height = `${Math.floor(pinch.height)}px`;
      }
      pinch = null;
      swipe = null;
      pan = null;
    };
    node.addEventListener('touchstart', start, { passive: false });
    node.addEventListener('touchmove', move, { passive: false });
    node.addEventListener('touchend', end);
    node.addEventListener('touchcancel', cancel);
    return () => {
      node.removeEventListener('touchstart', start);
      node.removeEventListener('touchmove', move);
      node.removeEventListener('touchend', end);
      node.removeEventListener('touchcancel', cancel);
    };
  }, [document, loading, error, zoom, page]);

  const turnPage = (direction: number) => {
    if (!document || loading || error) return;
    const next = Math.max(1, Math.min(document.numPages, page + direction));
    if (next === page) return;
    setZoom(1);
    setLoading(true);
    setPage(next);
  };

  const button = { width: 44, height: 44, flexShrink: 0, padding: 0, margin: 0, border: '1px solid #c9d9e6', borderRadius: 8, background: '#fff', color: navy, font: 'inherit', fontSize: 20, display: 'grid', placeItems: 'center', boxSizing: 'border-box' as const };
  return (
    <div data-pdf-preview style={{ position: 'relative', width: '100%', height: '100%', flex: 1, minWidth: 0, minHeight: 0, boxSizing: 'border-box', overflow: 'hidden', display: 'flex', flexDirection: 'column', fontFamily: 'system-ui, sans-serif', color: navy, background: '#eaf1f7' }}>
      <style>{`
        html, body, #root { width: 100%; height: 100%; margin: 0; padding: 0; }
        [data-pdf-preview], [data-pdf-preview] * { box-sizing: border-box; }
        [data-pdf-pages]::-webkit-scrollbar { display: none; }
        [data-pdf-preview] button:disabled { opacity: .4; }
        [data-pdf-preview] button:focus-visible { outline: 2px solid ${navy}; outline-offset: 2px; }
      `}</style>
      <div role="toolbar" aria-label="PDF-Seiten" style={{ width: '100%', display: 'grid', gridTemplateColumns: '44px minmax(52px, 1fr) 44px', alignItems: 'center', gap: 8, padding: '8px 12px', flexShrink: 0, background: '#fff' }}>
        <button style={button} disabled={!document || loading || page === 1} onClick={() => turnPage(-1)} aria-label="Vorherige Seite">‹</button>
        <span aria-live="polite" style={{ textAlign: 'center', whiteSpace: 'nowrap', fontSize: 14, fontVariantNumeric: 'tabular-nums' }}>{document ? `${page} / ${document.numPages}` : 'PDF'}</span>
        <button style={button} disabled={!document || loading || page === document.numPages} onClick={() => turnPage(1)} aria-label="Nächste Seite">›</button>
      </div>
      {loading && !error ? <div role="status" style={{ position: 'absolute', top: 68, left: 12, right: 12, padding: 8, textAlign: 'center', background: '#fff', pointerEvents: 'none', zIndex: 1 }}>PDF wird geladen…</div> : null}
      {error ? <div role="alert" style={{ padding: 20, textAlign: 'center' }}>
        <p>{error}</p><button style={button} onClick={() => setRetry(r => r + 1)}>Erneut versuchen</button>
      </div> : null}
      <div
        ref={container}
        data-pdf-pages
        style={{ position: 'relative', width: '100%', flex: 1, minWidth: 0, minHeight: 0, overflow: 'auto', scrollbarWidth: 'none', padding: '12px 0', touchAction: 'none' }}
      >
        <canvas ref={canvas} role="img" aria-label={`PDF-Seite ${page}`} style={{ display: error ? 'none' : 'block', margin: '0 auto', background: '#fff' }} />
      </div>
    </div>
  );
}
