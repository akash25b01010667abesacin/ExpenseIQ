import type { IncomingMessage, ServerResponse } from 'http';
import type { Express, Request, Response } from 'express';
import { createApiApp, logServerError } from '../server/createApiApp';

let cachedApp: Express | null = null;

function getApp(): Express {
  if (!cachedApp) {
    cachedApp = createApiApp();
  }
  return cachedApp;
}

export default function handler(req: IncomingMessage, res: ServerResponse): void {
  try {
    const app = getApp();
    app(req as Request, res as Response);
  } catch (err) {
    logServerError('vercel_handler_invocation', err, {
      method: req.method,
      url: req.url,
    });
    if (!res.headersSent) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ error: 'Internal server error' }));
    }
  }
}
