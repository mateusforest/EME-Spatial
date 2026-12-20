import * as ort from 'onnxruntime-web/wasm'
import wasm from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url'
ort.env.wasm.numThreads = 1
ort.env.wasm.wasmPaths = { wasm: new URL(wasm, self.location.href).href }
let session
self.onmessage = async ({ data: { pixels, w, h } }) => {
  try {
    if (!session) {
      const response = await fetch(
        'https://huggingface.co/onnx-community/depth-anything-v2-small/resolve/4472b7362082ad9968fee890ca0f1e5aca36b93d/onnx/model_quantized.onnx',
        { cache: 'force-cache', credentials: 'omit' },
      )
      if (!response.ok) throw Error()
      session = await ort.InferenceSession.create(new Uint8Array(await response.arrayBuffer()), {
        executionProviders: ['wasm'],
      })
    }
    let n = w * h,
      x = new Float32Array(3 * n)
    for (let i = 0; i < n; i++) {
      x[i] = (pixels[4 * i] / 255 - 0.485) / 0.229
      x[n + i] = (pixels[4 * i + 1] / 255 - 0.456) / 0.224
      x[n * 2 + i] = (pixels[4 * i + 2] / 255 - 0.406) / 0.225
    }
    const r = await session.run({ pixel_values: new ort.Tensor('float32', x, [1, 3, h, w]) })
    let z = r.predicted_depth.data,
      lo = Infinity,
      hi = -Infinity
    for (const a of z) {
      lo = Math.min(lo, a)
      hi = Math.max(hi, a)
    }
    let out = Uint8Array.from(z, (v) => (255 * (v - lo)) / (hi - lo || 1))
    self.postMessage({ out, w, h }, [out.buffer])
  } catch {
    self.postMessage({ error: true })
  }
}
