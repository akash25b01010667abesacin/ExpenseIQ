import serverless from 'serverless-http';
import { createApiApp, logServerError } from '../../server/createApiApp';

interface NetlifyEvent {
  path?: string;
  rawUrl?: string;
  httpMethod?: string;
  headers?: Record<string, string | undefined>;
  queryStringParameters?: Record<string, string | undefined> | null;
  multiValueQueryStringParameters?: Record<string, string[] | undefined> | null;
  body?: string | null;
  isBase64Encoded?: boolean;
}

interface NetlifyContext {
  functionName?: string;
  awsRequestId?: string;
}

type ServerlessHandler = ReturnType<typeof serverless>;

let cachedHandler: ServerlessHandler | null = null;

function getHandler(): ServerlessHandler {
  if (!cachedHandler) {
    const app = createApiApp();
    cachedHandler = serverless(app);
  }
  return cachedHandler;
}

function normalizeNetlifyPath(event: NetlifyEvent): NetlifyEvent {
  const rawPath = event.path || '/';
  let normalizedPath = rawPath;

  if (rawPath.startsWith('/.netlify/functions/api')) {
    const suffix = rawPath.slice('/.netlify/functions/api'.length);
    normalizedPath = suffix ? `/api${suffix.startsWith('/') ? suffix : `/${suffix}`}` : '/api/health';
  } else if (!rawPath.startsWith('/api')) {
    normalizedPath = `/api${rawPath.startsWith('/') ? rawPath : `/${rawPath}`}`;
  }

  if (normalizedPath === rawPath) {
    return event;
  }

  return {
    ...event,
    path: normalizedPath,
  };
}

export const handler = async (event: NetlifyEvent, context: NetlifyContext) => {
  try {
    const fn = getHandler();
    const normalizedEvent = normalizeNetlifyPath(event);
    return await fn(normalizedEvent, context);
  } catch (err) {
    logServerError('netlify_handler_invocation', err, {
      method: event.httpMethod,
      path: event.path,
    });
    return {
      statusCode: 500,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({ error: 'Internal server error' }),
    };
  }
};
