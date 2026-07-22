import axios from "axios";

export const api = axios.create({
  baseURL: "http://localhost:5000/api",
  withCredentials: true,
  timeout: 15000,
});

/**
 * FIX -- this interceptor did not exist before, even though tokens.js's
 * comment on the backend's /auth/refresh route claimed it was "called
 * automatically by axios when an access token expires." Without it, the
 * access token (15 min lifetime) would silently expire and every request
 * after that just failed with 401 -- there was no recovery except logging
 * in again, which is a big part of what "login/auth stops working after a
 * while" was actually caused by (the other big part was Login.jsx always
 * showing "Invalid credentials" regardless of the real error -- see the
 * comment there).
 *
 * How it works: if any request comes back 401 AND we haven't already
 * retried it, silently call /auth/refresh (which reads the httpOnly
 * refreshToken cookie -- see tokens.js), then replay the original request
 * exactly once with the new access token cookie now set. If the refresh
 * itself fails (refresh token expired/revoked too), give up and let the
 * 401 propagate -- that's a real "please log in again" situation, not a
 * silent-fixable one.
 *
 * `_retry` on the request config is how we make sure this only ever
 * happens ONCE per request, so a genuinely dead session can't loop forever
 * retrying against /auth/refresh.
 */
let refreshInFlight = null; // NEW -- de-dupes concurrent 401s into a single /auth/refresh call

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const { config, response } = error;

    // Excludes only login/refresh themselves (retrying THOSE on a 401
    // would loop or interfere with a genuinely wrong password). /auth/me
    // is deliberately NOT excluded -- on page load with an expired access
    // token but a still-valid refresh token, /auth/me needs this same
    // refresh-and-retry to correctly detect "still logged in" instead of
    // being treated as logged out.
    const isAuthAction = config?.url?.includes("/auth/login") || config?.url?.includes("/auth/refresh");

    if (response?.status === 401 && config && !config._retry && !isAuthAction) {
      config._retry = true;
      try {
        // If several requests 401 at the same moment (common right after
        // expiry -- a page firing off several GETs at once), only send ONE
        // /auth/refresh call and have all of them wait on it, instead of
        // racing multiple refreshes (which would rotate the refresh token
        // out from under each other).
        refreshInFlight = refreshInFlight || api.post("/auth/refresh");
        await refreshInFlight;
        refreshInFlight = null;
        return api(config); // replay the original request now that the cookie is refreshed
      } catch (refreshErr) {
        refreshInFlight = null;
        // Refresh token itself is expired/revoked -- this IS a real
        // "you're logged out" case. Send them to the login page instead of
        // leaving them stuck on a broken dashboard.
        if (typeof window !== "undefined" && !window.location.pathname.startsWith("/login")) {
          window.location.href = "/login";
        }
        return Promise.reject(refreshErr);
      }
    }

    return Promise.reject(error);
  }
);

const CACHE_TTL_MS = 30 * 1000;
const cacheStore = new Map();

function cacheKey(url, params) {
  return `${url}?${JSON.stringify(params || {})}`;
}

export async function cachedGet(url, params) {
  const key = cacheKey(url, params);
  const cached = cacheStore.get(key);

  if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
    return cached.data;
  }

  const response = await api.get(url, { params });
  cacheStore.set(key, { data: response.data, timestamp: Date.now() });
  return response.data;
}

export function invalidateCache(urlPrefix) {
  for (const key of cacheStore.keys()) {
    if (key.startsWith(urlPrefix)) cacheStore.delete(key);
  }
}
