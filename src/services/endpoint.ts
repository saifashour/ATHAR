// On Vercel use the deployed function directly. No dependency on framework rewrite order.
export function apiPath(path: string) {
  const serverless = typeof __ATHAR_SERVERLESS__ !== 'undefined' && __ATHAR_SERVERLESS__;
  return serverless && path.startsWith('/api/')
    ? '/api/athar?route=' + encodeURIComponent(path.slice(5))
    : path;
}
declare const __ATHAR_SERVERLESS__: boolean;
declare const __ATHAR_BUILD__: string;
export const buildId = typeof __ATHAR_BUILD__ === 'undefined' ? 'clinic-2' : __ATHAR_BUILD__;
