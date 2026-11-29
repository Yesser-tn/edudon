import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { AppComponent } from './app/app.component';

// All providers live in app.config.ts. Adding them here again (as before) silently
// replaced the toast configuration with the library defaults and ran the auth
// interceptor twice on every request.
bootstrapApplication(AppComponent, appConfig)
  .catch(err => console.error(err));
