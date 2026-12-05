import { provideZoneChangeDetection } from "@angular/core";
import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { AppComponent } from './app/app.component';

// All providers live in app.config.ts. Adding them here again (as before) silently
// replaced the toast configuration with the library defaults and ran the auth
// interceptor twice on every request.
// The browser may offer installing before Angular has started: keep that offer for PwaService.
window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault();
  (window as any).__edudonInstallPrompt = event;
}, { once: true });

bootstrapApplication(AppComponent, {...appConfig, providers: [provideZoneChangeDetection(), ...appConfig.providers]})
  .catch(err => console.error(err));
