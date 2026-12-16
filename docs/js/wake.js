// Keeping the screen on while a tool is listening.
//
// A tuner is used with both hands on the guitar. Nobody taps the screen while they turn a
// machine head, so the phone's own idle timer fires mid-tune, the screen locks, and on both
// platforms the page is hidden and the microphone stops: the needle freezes on the last
// reading it had, which is worse than going blank, because it still looks like an answer.
//
// The Screen Wake Lock API is the whole mechanism. It needs no native plugin and no new
// permission, but it is a request, not a guarantee: the system refuses it on low battery, and
// it is released automatically whenever the document is hidden. That means the lock must be
// taken again on the way back from the background, which is what the visibilitychange listener
// below is for.
//
// Everything here fails quietly. A phone that does not grant a wake lock is the behaviour we
// already shipped, and no tool should refuse to listen because the screen may dim.

let sentinel = null;
let holders = 0;

async function take() {
  if (sentinel || holders === 0) return;
  if (!('wakeLock' in navigator)) return;
  try {
    const lock = await navigator.wakeLock.request('screen');
    // Stop may have been pressed while the request was still in the air. Nobody is holding it
    // any more, so let it go now rather than leaving the screen on for good.
    if (holders === 0) { lock.release().catch(() => {}); return; }
    sentinel = lock;
    // The system can drop it on its own (battery saver, a call). Forget the sentinel so the
    // next return from the background asks again rather than holding a dead one.
    sentinel.addEventListener('release', () => { sentinel = null; });
  } catch {
    // Not granted. The tool carries on without it.
    sentinel = null;
  }
}

/** Ask for the screen to stay on. Every call must be matched by one letSleep(). */
export function keepAwake() {
  holders++;
  take();
}

/** Give up one claim on the screen. The lock drops when the last holder lets go. */
export function letSleep() {
  if (holders > 0) holders--;
  if (holders > 0 || !sentinel) return;
  const held = sentinel;
  sentinel = null;
  held.release().catch(() => { /* already gone */ });
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') take();
});
