import { ApplicationConfig } from '@angular/core';
import { registerLocaleData } from '@angular/common';
import localeFr from '@angular/common/locales/fr';
import { provideRouter, withInMemoryScrolling, withRouterConfig } from '@angular/router';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideAnimations } from '@angular/platform-browser/animations';
import { provideToastr } from 'ngx-toastr';
import { AppToastComponent } from './_shared/feedback/app-toast.component';
import { routes } from './app.routes';
import { authInterceptor } from './_helpers/auth.interceptor';

registerLocaleData(localeFr);   // dates of the admin space

export const appConfig: ApplicationConfig = {
  providers: [
    provideRouter(
      routes,
      withRouterConfig({ onSameUrlNavigation: 'reload' }),
      withInMemoryScrolling({ scrollPositionRestoration: 'top' })
    ),
    provideHttpClient(withInterceptors([authInterceptor])),
    provideAnimations(),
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
