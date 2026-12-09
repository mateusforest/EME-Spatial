const assets = new Set(['1', '2', '96188', '2275207']);

export default async function endpoint(req, res) {
  const asset = req.query.asset;
  if (req.method !== 'GET' || !assets.has(asset)) return res.status(404).end();
  const token = process.env.ATLANTICO_CESIUM_ION;
  if (!token) return res.status(503).end();
  const response = await fetch('https://api.cesium.com/v1/assets/' + asset + '/endpoint', {
    headers: {Authorization: 'Bearer ' + token, Referer: 'https://www.emespatial.com/'},
    signal: AbortSignal.timeout(12000)
  });
  if (!response.ok) return res.status(response.status).end();
  res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=180');
  return res.json(await response.json());
}
