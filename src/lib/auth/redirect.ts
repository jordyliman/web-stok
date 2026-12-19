export const LOGIN_PATH = "/login";
export const HOME_PATH = "/";

/**
 * Only allow redirects to a path on this site after login, never to another
 * origin ("//evil.test", "https://...", "/\\evil.test").
 */
export function safeNextPath(next: string | null | undefined): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) {
    return HOME_PATH;
  }
  if (next === LOGIN_PATH || next.startsWith(`${LOGIN_PATH}?`) || next.startsWith(`${LOGIN_PATH}/`)) {
    return HOME_PATH;
  }
  return next;
}

/**
 * Where the proxy should send a request, or null to let it through.
 * Every route needs a signed-in user except /login; a signed-in user
 * visiting /login goes home.
 */
export function authRedirect(
  pathname: string,
  search: string,
  isSignedIn: boolean,
): string | null {
  const isLoginPage = pathname === LOGIN_PATH || pathname.startsWith(`${LOGIN_PATH}/`);
  if (!isSignedIn && !isLoginPage) {
    const next = `${pathname}${search}`;
    return next === HOME_PATH
      ? LOGIN_PATH
      : `${LOGIN_PATH}?next=${encodeURIComponent(next)}`;
  }
  if (isSignedIn && isLoginPage) {
    return HOME_PATH;
  }
  return null;
}
