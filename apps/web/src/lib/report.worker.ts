import {
  buildPDFBlob,
  buildXLSXBlob,
  ReportWorkerRequest,
  ReportWorkerResponse,
} from './exporters';

const workerScope = self as unknown as {
  postMessage(message: ReportWorkerResponse): void;
  onmessage: ((ev: MessageEvent<ReportWorkerRequest>) => void) | null;
};

workerScope.onmessage = (ev) => {
  try {
    const req = ev.data;
    const blob =
      req.kind === 'pdf'
        ? buildPDFBlob(req.title, req.subtitle, req.sections)
        : buildXLSXBlob(req.sheets);
    if (!blob) throw new Error('sin datos para exportar');
    workerScope.postMessage({ ok: true, blob });
  } catch (e) {
    workerScope.postMessage({ ok: false, error: e instanceof Error ? e.message : String(e) });
  }
};
