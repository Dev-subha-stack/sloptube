// "Keep this account signed in on this device". The sign-in itself always lives in this
// browser's storage; when someone unticks the box we note it and sign them out the next
// time the browser is opened afresh. The "browser still open" marker is a session cookie,
// which every tab shares and the browser drops when it closes.

export const KEEP_KEY = "sloptube-keep-signed-in";
const ALIVE_COOKIE = "sloptube_open";

/** True when the saved choice says "don't keep me" and this is a freshly opened browser. */
export function shouldSignOutOnOpen(choice: string | null, browserStillOpen: boolean): boolean {
  return choice === "off" && !browserStillOpen;
}

function stillOpen(): boolean {
  return document.cookie.split("; ").some((c) => c === `${ALIVE_COOKIE}=1`);
}
function markOpen() {
  document.cookie = `${ALIVE_COOKIE}=1; path=/; SameSite=Lax`;
}

/** Called when someone signs in: remembers what the checkbox said. */
export function saveKeepChoice(keep: boolean) {
  try {
    localStorage.setItem(KEEP_KEY, keep ? "on" : "off");
    markOpen();
  } catch {
    // storage blocked: the account simply stays signed in
  }
}

export function readKeepChoice(): boolean {
  try {
    return localStorage.getItem(KEEP_KEY) !== "off";
  } catch {
    return true;
  }
}

/** Called once when the site opens. Returns true when the account should be signed out now. */
export function keepCheckOnOpen(): boolean {
  try {
    const out = shouldSignOutOnOpen(localStorage.getItem(KEEP_KEY), stillOpen());
    markOpen();
    if (out) localStorage.removeItem(KEEP_KEY);
    return out;
  } catch {
    return false;
  }
}
