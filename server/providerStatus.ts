// Only bounded cause codes may cross the public boundary. The upstream message
// can contain request text, URLs or credentials and must not be returned or logged.
export function providerStatus(err: unknown) {
  const e = err as { status?: number; statusCode?: number; name?: string; message?: string } | null;
  const status = Number(e?.status ?? e?.statusCode);
  const detail = String(e?.message ?? '');
  if (
    /API_KEY_INVALID|API key (?:not valid|expired|has been)|GEMINI_API_KEY is not configured|API key was reported|unauthenticated/i.test(
      detail,
    ) ||
    status === 401
  )
    return 'provider_key';
  if (status === 429 || /RESOURCE_EXHAUSTED|quota exceeded/i.test(detail)) return 'provider_quota';
  if (status === 403) return 'provider_denied';
  if (status === 404 || /model.*not (found|supported)/i.test(detail)) return 'provider_model';
  if (status === 400 || status === 422) return 'provider_request';
  if (status === 503 || status === 500 || status === 502) return 'provider_busy';
  if (status === 504 || e?.name === 'TimeoutError' || e?.name === 'AbortError') return 'provider_timeout';
  if (/fetch failed|network error|ECONN/i.test(detail)) return 'provider_network';
  return 'personalization_unavailable';
}
