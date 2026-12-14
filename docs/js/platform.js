// Which side of the fence the page is running on: the public web, or one of the two apps.
//
// This asks "is this a real web address?" rather than "is this the app?". Asking the second
// question means trusting a signal from the native bridge, and when that signal is missing the
// answer is wrong inside the shipped app, which is the failure that matters. Asking the first
// means anything unrecognised is treated as the app. Capacitor serves iOS from
// capacitor://localhost and Android from https://localhost, and a dev server is
// http://localhost, so all three fall out.
export function isPublicWeb() {
  try {
    const web = location.protocol === 'https:' || location.protocol === 'http:';
    const local = location.hostname === 'localhost'
      || location.hostname === '127.0.0.1'
      || location.hostname === '[::1]'
      || location.hostname === '';
    return web && !local;
  } catch {
    return false;
  }
}
