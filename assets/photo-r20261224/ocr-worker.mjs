/* Runs the on-device reader in its own thread: the screen stays alive, and WebAssembly is allowed only for this file ('wasm-unsafe-eval' in its own Content-Security-Policy), not for the whole app. */
import { read } from './ocr-device.mjs';
onmessage = async e => { const { id, photo, ...opts } = e.data; try { postMessage({ id, ok: true, result: await read(photo, { ...opts, onStatus: status => postMessage({ id, status }) }) }); } catch (x) { postMessage({ id, ok: false, error: String(x?.message || x).slice(0, 200) }); } };
