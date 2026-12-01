const https = require('node:https');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

const PROXY_ROUTES = [
  {
    prefix: '/api-proxy',
    host: 'www2.hs-esslingen.de',
    basePath: '/~chkohl/chat',
  },
  {
    prefix: '/api-backup-proxy',
    host: 'api.chat.throin.de',
    basePath: '',
  },
];

function createApiProxyMiddleware(metroMiddleware) {
  return (req, res, next) => {
    const reqUrl = req.url || '';
    const route = PROXY_ROUTES.find(
      (r) => reqUrl === r.prefix || reqUrl.startsWith(`${r.prefix}/`) || reqUrl.startsWith(`${r.prefix}?`),
    );
    if (!route) {
      return metroMiddleware(req, res, next);
    }

    const suffix = reqUrl.slice(route.prefix.length);
    const normalizedSuffix = suffix.startsWith('/')
      ? suffix
      : suffix.startsWith('?')
        ? `/${suffix}`
        : '/';
    const targetPath = `${route.basePath}${normalizedSuffix}`;

    const forwardHeaders = {
      host: route.host,
      'accept-encoding': 'identity',
    };
    for (const key of ['accept', 'content-type', 'content-length', 'x-access-token']) {
      if (req.headers[key] !== undefined) {
        forwardHeaders[key] = req.headers[key];
      }
    }

    const proxyReq = https.request(
      {
        hostname: route.host,
        port: 443,
        path: targetPath,
        method: req.method || 'GET',
        headers: forwardHeaders,
      },
      (proxyRes) => {
        const outHeaders = {};
        for (const [k, v] of Object.entries(proxyRes.headers)) {
          const lower = k.toLowerCase();
          if (
            lower.startsWith('access-control-') ||
            lower === 'transfer-encoding' ||
            lower === 'connection' ||
            lower === 'keep-alive'
          ) {
            continue;
          }
          if (v !== undefined) {
            outHeaders[k] = v;
          }
        }
        outHeaders['cache-control'] = 'no-store';
        res.writeHead(proxyRes.statusCode || 502, outHeaders);
        proxyRes.pipe(res);
      },
    );

    proxyReq.on('error', (err) => {
      if (!res.headersSent) {
        res.writeHead(502, { 'content-type': 'application/json' });
        res.end(
          JSON.stringify({
            status: 'error',
            code: 502,
            message: `Proxy-Fehler zu ${route.host}: ${err.message}`,
          }),
        );
      }
    });

    req.pipe(proxyReq);
  };
}

config.server = {
  ...config.server,
  enhanceMiddleware: (metroMiddleware) => createApiProxyMiddleware(metroMiddleware),
};

module.exports = config;
