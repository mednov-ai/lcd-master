/**
 * A note on this device that an employee is signed in to the admin (specs/admin-workspace): the site shows
 * the "Admin" link by it, without asking the server for every visitor. It opens nothing: the server checks
 * the session, and without one the link leads to the sign-in form.
 */
const KEY = 'lcd.staff';
const ON = '1';

function storage(): Storage | undefined {
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
}

export function markStaff(signedIn: boolean): void {
  const store = storage();
  if (!store) return;
  try {
    if (signedIn) store.setItem(KEY, ON);
    else store.removeItem(KEY);
  } catch {
    // Private mode with no room: the link simply does not show.
  }
}

export function isStaffMarked(): boolean {
  return storage()?.getItem(KEY) === ON;
}
