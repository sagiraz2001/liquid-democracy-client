const DEFAULT_PATH = '/'

/**
 * Returns `target` only when it is a path inside this app; anything else becomes '/'.
 * Login always leads to '/', so no screen uses this today. Any future link that carries a target must.
 */
export function getSafeRedirect(target) {
  if (typeof target !== 'string' || !target.startsWith('/') || target.startsWith('//')) {
    return DEFAULT_PATH
  }
  try {
    // The URL parser also catches tricks such as "/\evil.com", which browsers read as "//evil.com".
    const url = new URL(target, window.location.origin)
    // A path like "/x/..//evil.com" is normalised to "//evil.com", so check the result too.
    if (url.origin !== window.location.origin || url.pathname.startsWith('//')) {
      return DEFAULT_PATH
    }
    return url.pathname + url.search + url.hash
  } catch {
    return DEFAULT_PATH
  }
}
