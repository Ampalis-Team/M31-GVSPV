import { IncomingMessage, ServerResponse } from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { getAbsoluteFSPath } from 'swagger-ui-dist';
import { sendJson } from './http';
import { openApiDocument } from './openapi';

const swaggerUiDir = getAbsoluteFSPath();

const STATIC_ASSETS = new Map<string, string>([
  ['swagger-ui.css', 'text/css; charset=utf-8'],
  ['swagger-ui-bundle.js', 'application/javascript; charset=utf-8'],
  ['swagger-ui-standalone-preset.js', 'application/javascript; charset=utf-8'],
  ['favicon-16x16.png', 'image/png'],
  ['favicon-32x32.png', 'image/png'],
]);

const SWAGGER_HTML = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>notifications API</title>
    <link rel="icon" type="image/png" href="./favicon-32x32.png" sizes="32x32" />
    <link rel="icon" type="image/png" href="./favicon-16x16.png" sizes="16x16" />
    <link rel="stylesheet" href="./swagger-ui.css" />
  </head>
  <body>
    <div id="swagger-ui"></div>
    <script src="./swagger-ui-bundle.js" charset="UTF-8"></script>
    <script src="./swagger-ui-standalone-preset.js" charset="UTF-8"></script>
    <script src="./swagger-initializer.js" charset="UTF-8"></script>
  </body>
</html>
`;

// Relative URL works both directly on :3006/docs/ and behind /api/notifications/docs/.
const SWAGGER_INITIALIZER = `window.onload = function () {
  window.ui = SwaggerUIBundle({
    url: '../docs-json',
    dom_id: '#swagger-ui',
    presets: [SwaggerUIBundle.presets.apis, SwaggerUIStandalonePreset],
    layout: 'StandaloneLayout',
  });
};
`;

function sendText(
  res: ServerResponse,
  statusCode: number,
  contentType: string,
  body: string,
): void {
  res.writeHead(statusCode, {
    'Content-Type': contentType,
    'Content-Length': Buffer.byteLength(body),
  });
  res.end(body);
}

export async function handleDocsRequest(
  req: IncomingMessage,
  res: ServerResponse,
  pathname: string,
): Promise<boolean> {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return false;
  }

  if (pathname === '/docs-json') {
    sendJson(res, 200, openApiDocument);
    return true;
  }

  // Relative redirect keeps relative asset URLs working directly and behind Nginx.
  if (pathname === '/docs') {
    res.writeHead(302, { Location: 'docs/' });
    res.end();
    return true;
  }

  if (pathname === '/docs/' || pathname === '/docs/index.html') {
    sendText(res, 200, 'text/html; charset=utf-8', SWAGGER_HTML);
    return true;
  }

  if (pathname === '/docs/swagger-initializer.js') {
    sendText(
      res,
      200,
      'application/javascript; charset=utf-8',
      SWAGGER_INITIALIZER,
    );
    return true;
  }

  if (pathname.startsWith('/docs/')) {
    const fileName = pathname.slice('/docs/'.length);
    const contentType = STATIC_ASSETS.get(fileName);
    if (!contentType) {
      return false;
    }
    const content = await readFile(path.join(swaggerUiDir, fileName));
    res.writeHead(200, {
      'Content-Type': contentType,
      'Content-Length': content.length,
    });
    res.end(content);
    return true;
  }

  return false;
}
