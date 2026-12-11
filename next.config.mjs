/** @type {import('next').NextConfig} */
// This workshop environment serves the app through a reverse proxy at
// $WORKSHOP_URL/app/<port>/ that STRIPS that prefix before forwarding to
// this server (confirmed empirically: the server sees "/", not
// "/app/<port>/"), so `basePath` must stay unset -- Next would then expect
// routes under a prefix the server never actually receives, and 404 on
// everything. Only `assetPrefix` is needed, so emitted <script>/<link> URLs
// (/_next/static/...) carry the prefix the *browser* has to request through,
// which the proxy then strips back off on the way in. Set BASE_PATH only
// when serving through that proxy; plain `npm run dev` / localhost access
// stays prefix-free.
const basePath = process.env.BASE_PATH || ''

const nextConfig = {
  // Hides the Next.js "N" badge shown at the bottom left in development.
  devIndicators: false,
  ...(basePath
    ? {
        assetPrefix: basePath,
        // The browser's origin (the CloudFront domain) differs from the
        // dev server's own origin (127.0.0.1:<port>) once requests go
        // through the proxy; without this Next treats every request as a
        // cross-origin dev request and warns on each one.
        allowedDevOrigins: [new URL(process.env.WORKSHOP_URL || 'http://localhost').hostname],
      }
    : {}),
}
export default nextConfig
