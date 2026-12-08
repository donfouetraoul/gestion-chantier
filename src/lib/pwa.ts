export type InstallState = "installed" | "ios" | "other";

/** iPhone / iPad (y compris iPadOS qui se présente comme un Mac tactile). */
export function isIos(ua: string, maxTouchPoints = 0): boolean {
  return /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && maxTouchPoints > 1);
}

/** Safari iOS uniquement : Chrome/Firefox/Edge sur iPhone ne proposent pas « Sur l'écran d'accueil » de la même façon. */
export function isIosSafari(ua: string): boolean {
  return /Safari/i.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS|GSA/i.test(ua);
}

export function installState(opts: { standalone: boolean; ua: string; maxTouchPoints?: number }): InstallState {
  if (opts.standalone) return "installed";
  return isIos(opts.ua, opts.maxTouchPoints) ? "ios" : "other";
}

/** Événement non standard fourni par Chrome / Edge / Samsung Internet sur Android. */
export interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}
