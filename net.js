// Runs the photo cut-out model in a worker of its own, so its memory can be handed back to the phone afterwards.
// The page prepares the engine once and passes it in with the first message: preparing it is what takes the most memory.
const at = f => new URL('cut/' + f, self.location.href).href;
let ready = null;
function start(engine) {
  const make = WebAssembly.instantiate.bind(WebAssembly), use = async (_, imports) => ({ module: engine, instance: await make(engine, imports) });
  WebAssembly.instantiate = use; WebAssembly.instantiateStreaming = use;
  importScripts('cut/ort.wasm.min.js');
  ort.env.wasm.numThreads = 1; ort.env.wasm.wasmPaths = { mjs: at('ort-wasm-simd-threaded.mjs'), wasm: at('ort-wasm-simd-threaded.wasm') };
  return (async () => { const m = await fetch(at('u2netp.wasm')); if (!m.ok) throw new Error('model ' + m.status); return ort.InferenceSession.create(new Uint8Array(await m.arrayBuffer()), { executionProviders: ['wasm'] }); })();
}
self.onmessage = async e => { try { ready = ready || start(e.data.engine); const s = await ready, N = 320, o = await s.run({ [s.inputNames[0]]: new ort.Tensor('float32', e.data.input, [1, 3, N, N]) }), d = Float32Array.from(o[s.outputNames[0]].data); self.postMessage(d, [d.buffer]); } catch (x) { self.postMessage({ error: String(x?.message || x) }); } };
