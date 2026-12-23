import '@testing-library/jest-dom/vitest';
import { vi } from 'vitest';

// Integration requests belong to the disposable Playwright API. Individual
// unit tests can still install their own response fixtures with vi.stubGlobal.
globalThis.fetch = vi.fn<typeof fetch>().mockRejectedValue(new Error('Offline unit test'));

// jsdom does not implement scrolling or the native dialog lifecycle.
window.scrollTo = vi.fn();
HTMLDialogElement.prototype.showModal = function () { this.open = true; };
HTMLDialogElement.prototype.close = function () { this.open = false; };

class ResizeObserverMock {
  observe() {}
  unobserve() {}
  disconnect() {}
}

if (typeof window !== 'undefined' && !window.ResizeObserver) {
  window.ResizeObserver = ResizeObserverMock;
}
