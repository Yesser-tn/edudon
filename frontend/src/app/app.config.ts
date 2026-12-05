import { ApplicationConfig, isDevMode } from '@angular/core';
import { provideServiceWorker } from '@angular/service-worker';
import { registerLocaleData } from '@angular/common';
import localeFr from '@angular/common/locales/fr';
import { ActivatedRouteSnapshot, provideRouter, withInMemoryScrolling, withRouterConfig, withViewTransitions } from '@angular/router';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideToastr } from 'ngx-toastr';
import { AppToastComponent } from './_shared/feedback/app-toast.component';
import { routes } from './app.routes';
import { authInterceptor } from './_helpers/auth.interceptor';

registerLocaleData(localeFr);   // dates of the admin space

/** "donateur/messages/12": the screen shown, without query or fragment. */
function cheminDe(route: ActivatedRouteSnapshot): string {
  const parts: string[] = [];
  for (let r: ActivatedRouteSnapshot | null = route.root; r; r = r.firstChild) parts.push(...r.url.map(u => u.path));
  return parts.join('/');
}

export const appConfig: ApplicationConfig = {
  providers: [
    provideRouter(
      routes,
      withRouterConfig({ onSameUrlNavigation: 'reload' }),
      withInMemoryScrolling({ scrollPositionRestoration: 'top' }),
      // Screens fade into each other (styles.css). Changing only filters or the search on the
      // same screen stays instant, and the first page load is not animated.
      withViewTransitions({
        skipInitialTransition: true,
        onViewTransitionCreated: ({ transition, from, to }) => {
          if (cheminDe(from) === cheminDe(to)) transition.skipTransition();
        }
      })
    ),
    provideHttpClient(withInterceptors([authInterceptor])),
    // Installable app: keeps the screens on the device and checks for new versions.
    // Off with `ng serve`, so development always shows the latest code.
    provideServiceWorker('ngsw-worker.js', {
      enabled: !isDevMode(),
      registrationStrategy: 'registerWhenStable:10000'   // the app keeps timers running, so it is rarely "stable"
    }),
    provideToastr({
      toastComponent: AppToastComponent,   // one consistent design for every toast
      positionClass: 'toast-bottom-right',
      timeOut: 3500,
      extendedTimeOut: 1500,
      progressBar: true,                   // drives the thin time line in AppToastComponent
      preventDuplicates: true,
      maxOpened: 1,          // never a stack of pop-ups
      autoDismiss: true,
      closeButton: false,
      tapToDismiss: true
    })
  ]
};
