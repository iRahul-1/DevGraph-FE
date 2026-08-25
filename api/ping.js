/** Temporary probe: confirms whether Vercel is picking up functions in api/ at all. */
export default function handler(req, res) {
  res.status(200).json({ ok: true, node: process.version, url: req.url })
}
