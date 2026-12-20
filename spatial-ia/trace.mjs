// Extract enclosed, approximately rectangular floor areas from black-on-white drawings.
export function trace(data, n, m, width, height) {
  const mask = new Uint8Array(n * m),
    queue = new Int32Array(n * m)
  for (let i = 0; i < mask.length; i++) {
    const k = i * 4
    if (data[k + 3] > 128 && data[k] * 0.3 + data[k + 1] * 0.59 + data[k + 2] * 0.11 < 120) mask[i] = 1
  }
  // Bridge small openings between long collinear segments, such as doors.
  function bridge(count, stride, start, gap) {
    let last = -1,
      run = 0
    for (let i = 0; i < count; i++) {
      const idx = start + i * stride
      if (mask[idx]) {
        if (
          run === 0 &&
          last >= 0 &&
          i - last <= gap &&
          i + 3 < count &&
          mask[idx + stride] &&
          mask[idx + 2 * stride] &&
          mask[idx + 3 * stride]
        )
          for (let j = last + 1; j < i; j++) mask[start + j * stride] = 1
        run++
        if (run >= 4) last = i
      } else run = 0
    }
  }
  for (let y = 0; y < m; y++) bridge(n, 1, y * n, Math.min(n * 0.16, (n / width) * 1.1))
  for (let x = 0; x < n; x++) bridge(m, n, x, Math.min(m * 0.16, (m / height) * 1.1))
  const boxes = [],
    round = (a) => Math.round(a * 10) / 10
  for (let i = 0; i < n * m; i++) {
    if (mask[i]) continue
    let l = n,
      t = m,
      r = 0,
      b = 0,
      a = 0,
      end = 1
    queue[0] = i
    mask[i] = 1
    while (a < end) {
      let p = queue[a++],
        x = p % n,
        y = Math.floor(p / n)
      l = Math.min(l, x)
      t = Math.min(t, y)
      r = Math.max(r, x)
      b = Math.max(b, y)
      for (const d of [x > 0 ? -1 : 0, x < n - 1 ? 1 : 0, -n, n])
        if (mask[p + d] === 0) {
          queue[end++] = p + d
          mask[p + d] = 1
        }
    }
    if (!l || !t || r === n - 1 || b === m - 1 || end < 0.57 * (r - l + 1) * (b - t + 1)) continue
    const x = round((width * l) / n),
      y = round((height * t) / m),
      w = round(round((width * (r + 1)) / n) - x),
      h = round(round((height * (b + 1)) / m) - y)
    if (w >= 1 && h >= 1) boxes.push({ x, y, w, h })
  }
  return boxes.sort((a, b) => b.w * b.h - a.w * a.h).slice(0, 45)
}
