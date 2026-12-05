import { Injectable, computed, inject, signal } from '@angular/core';
import { SwUpdate, VersionReadyEvent } from '@angular/service-worker';
import { filter } from 'rxjs';

/** The browser's install offer (Chrome, Edge, Samsung Internet…). Not in the DOM typings yet. */
interface InstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const VISITS_KEY = 'pwa.visits';
const SNOOZE_KEY = 'pwa.snoozeUntil';
const SNOOZE_DAYS = 30;
/** Never on the first visit: the member must have come back at least once. */
export const MIN_VISITS = 2;
const UPDATE_CHECK_MS = 6 * 60 * 60 * 1000;

export interface InstallState {
  /** The browser has an install offer ready (Android, computers). */
  canPrompt: boolean;
  /** iPhone / iPad: no offer, the member adds the app from the Share menu. */
  ios: boolean;
  /** Already running as an installed app. */
  installed: boolean;
  visits: number;
  /** Until when "Plus tard" holds (ms since epoch, 0 = never said). */
  snoozeUntil: number;
  now: number;
}

/** Whether to suggest installing on its own (the user menu offers it whenever possible). */
export function shouldSuggestInstall(s: InstallState): boolean {
  return !s.installed && (s.canPrompt || s.ios) && s.visits >= MIN_VISITS && s.now >= s.snoozeUntil;
}

/** Installing the app, being offline and new versions: everything the browser tells about the app itself. */
@Injectable({ providedIn: 'root' })
export class PwaService {
  /** Missing in tests and with `ng serve` without the provider: the app then behaves as a plain site. */
  private swUpdate = inject(SwUpdate, { optional: true });
  private offer: InstallPromptEvent | null = null;

  readonly canPrompt = signal(false);
  readonly installed = signal(isStandalone());
  readonly ios = isIos();
  readonly online = signal(navigator.onLine);
  /** A new version is downloaded and starts on the next load. */
  readonly updateReady = signal(false);
  /** The iPhone steps, opened from the user menu. */
  readonly iosHelp = signal(false);
  private snoozeUntil = signal(Number(localStorage.getItem(SNOOZE_KEY)) || 0);
  private visits = countVisit();

  /** For the user menu: installing is possible right now. */
  readonly installable = computed(() => !this.installed() && (this.canPrompt() || this.ios));
  /** For the suggestion card. */
  readonly suggest = computed(() => shouldSuggestInstall({
    canPrompt: this.canPrompt(), ios: this.ios, installed: this.installed(),
    visits: this.visits, snoozeUntil: this.snoozeUntil(), now: Date.now()
  }));

  constructor() {
    const early = (window as any).__edudonInstallPrompt as InstallPromptEvent | undefined;
    if (early) this.keepOffer(early);
    window.addEventListener('beforeinstallprompt', event => {
      event.preventDefault();               // we choose the moment, not the browser
      this.keepOffer(event as InstallPromptEvent);
    });
    window.addEventListener('appinstalled', () => {
      this.offer = null;
      this.canPrompt.set(false);
      this.installed.set(true);
    });
    window.addEventListener('online', () => this.online.set(true));
    window.addEventListener('offline', () => this.online.set(false));

    if (this.swUpdate?.isEnabled) {
      this.swUpdate.versionUpdates
        .pipe(filter((e): e is VersionReadyEvent => e.type === 'VERSION_READY'))
        .subscribe(() => this.updateReady.set(true));
      // A broken cache can only be fixed by loading the page again.
      this.swUpdate.unrecoverable.subscribe(() => this.updateReady.set(true));
      // An app left open for days still hears about new versions.
      setInterval(() => this.swUpdate!.checkForUpdate().catch(() => {}), UPDATE_CHECK_MS);
    }
  }

  /** Opens the browser's install window, or the iPhone steps. */
  async install(): Promise<void> {
    const offer = this.offer;
    if (offer) {
      this.offer = null;                    // an offer can only be shown once
      this.canPrompt.set(false);
      await offer.prompt();
      const { outcome } = await offer.userChoice;
      if (outcome === 'dismissed') this.snooze();
    } else if (this.ios) {
      this.iosHelp.set(true);
    }
  }

  /** "Plus tard": no suggestion for a month (the menu entry stays). */
  snooze(): void {
    const until = Date.now() + SNOOZE_DAYS * 24 * 60 * 60 * 1000;
    localStorage.setItem(SNOOZE_KEY, String(until));
    this.snoozeUntil.set(until);
    this.iosHelp.set(false);
  }

  reload(): void {
    document.location.reload();
  }

  private keepOffer(event: InstallPromptEvent): void {
    this.offer = event;
    this.canPrompt.set(true);
  }
}

function isStandalone(): boolean {
  return matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone === true;
}

/** iPhone or iPad (iPadOS presents itself as a Mac with a touch screen). */
function isIos(): boolean {
  const iDevice = /iphone|ipad|ipod/i.test(navigator.userAgent)
    || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  return iDevice && !isStandalone();
}

/** Counts visits, not page loads: once per browser session. */
function countVisit(): number {
  let visits = Number(localStorage.getItem(VISITS_KEY)) || 0;
  if (!sessionStorage.getItem(VISITS_KEY)) {
    visits++;
    localStorage.setItem(VISITS_KEY, String(visits));
    sessionStorage.setItem(VISITS_KEY, '1');
  }
  return visits;
}
