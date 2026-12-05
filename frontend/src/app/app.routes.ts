import { Routes, UrlMatchResult, UrlSegment } from '@angular/router';
import { authGuard } from './guards/auth.guard';
import { appEntry } from './_helpers/app-entry';

/** Screens shared by every logged-in space, so users never leave their space to reach them. */
const sharedChildren: Routes = [
  {
    path: 'notifications',
    loadComponent: () => import('./views/notifications/notifications.component').then(m => m.NotificationsComponent)
  },
  {
    path: 'profile',
    loadComponent: () => import('./views/user/profile/profile.component').then(m => m.ProfileComponent)
  }
];

/** Donor, beneficiary and new-user spaces share one layout; only the menu changes. */
const shell = () => import('./layouts/app-shell/app-shell.component').then(m => m.AppShellComponent);

/** Messaging is only for donors and beneficiaries (it is tied to a request). */
const messagingChildren: Routes = [
  // One route for the list and a conversation, so moving between them keeps the screen alive.
  { matcher: messagesMatcher, loadComponent: () => import('./views/messages/messages.component').then(m => m.MessagesComponent) },
  // Older notifications and emails point here.
  { path: 'chat/:demandeId', redirectTo: 'messages/:demandeId' }
];

export function messagesMatcher(segments: UrlSegment[]): UrlMatchResult | null {
  if (segments[0]?.path !== 'messages' || segments.length > 2) return null;
  return { consumed: segments, posParams: segments[1] ? { demandeId: segments[1] } : {} };
}

export const routes: Routes = [
  // ── Public ──────────────────────────────────────────────────────────────────
  // The installed app opens here (see manifest.webmanifest).
  { path: 'app', pathMatch: 'full', redirectTo: appEntry },
  {
    path: '',
    pathMatch: 'full',
    loadComponent: () => import('./views/welcome/welcome.component').then(m => m.WelcomeComponent)
  },
  {
    path: 'login',
    loadComponent: () => import('./layouts/login/login.component').then(m => m.LoginComponent)
  },
  {
    path: 'register',
    loadComponent: () => import('./layouts/register/register.component').then(m => m.RegisterComponent)
  },
  {
    path: 'verify-email',
    loadComponent: () => import('./layouts/verify-email/verify-email.component').then(m => m.VerifyEmailComponent)
  },
  {
    path: 'forgot-password',
    loadComponent: () => import('./layouts/forgot-password/forgot-password.component').then(m => m.ForgotPasswordComponent)
  },
  {
    path: 'reset-password',
    loadComponent: () => import('./layouts/reset-password/reset-password.component').then(m => m.ResetPasswordComponent)
  },

  // ── Admin ───────────────────────────────────────────────────────────────────
  {
    path: 'admin',
    canActivate: [authGuard],
    loadComponent: () => import('./layouts/espace-admin/espace-admin.component').then(m => m.EspaceAdminComponent),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      {
        path: 'dashboard',
        loadComponent: () => import('./views/admin/dashboard/dashboard.component').then(m => m.DashboardComponent)
      },
      {
        path: 'users',
        loadComponent: () => import('./views/admin/users/users.component').then(m => m.UsersComponent)
      },
      {
        path: 'dons-materiels',
        loadComponent: () => import('./views/admin/dons-materiels/dons-materiels.component').then(m => m.DonsMaterielsComponent)
      },
      {
        path: 'signalements',
        loadComponent: () => import('./views/admin/signalements/signalements.component').then(m => m.SignalementsComponent)
      },
      {
        path: 'remerciements',
        loadComponent: () => import('./views/admin/remerciements/remerciements.component').then(m => m.RemerciementsComponent)
      },
      {
        path: 'demandes',
        loadComponent: () => import('./views/admin/demandes/admin-demandes.component').then(m => m.AdminDemandesComponent)
      },
      {
        path: 'categories',
        loadComponent: () => import('./views/admin/categories/categories.component').then(m => m.CategoriesComponent)
      },
      ...sharedChildren
    ]
  },

  // ── Donateur ────────────────────────────────────────────────────────────────
  {
    path: 'donateur',
    canActivate: [authGuard],
    loadComponent: shell,
    data: { space: 'donateur' },
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      {
        path: 'dashboard',
        loadComponent: () => import('./views/donateur/dashboard/dashboard.component').then(m => m.DashboardComponent)
      },
      {
        path: 'ajouter-don',
        loadComponent: () => import('./views/donateur/ajouter-don/ajouter-don.component').then(m => m.AjouterDonComponent)
      },
      {
        path: 'mes-dons',
        loadComponent: () => import('./views/donateur/mes-dons/mes-dons.component').then(m => m.MesDonsComponent)
      },
      {
        path: 'demandes-recues',
        loadComponent: () => import('./views/donateur/demandes-recues/donateur-demandes-recues.component').then(m => m.DonateurDemandesRecuesComponent)
      },
      {
        path: 'besoins',
        loadComponent: () => import('./views/donateur/besoins/donateur-besoins.component').then(m => m.DonateurBesoinsComponent)
      },
      ...sharedChildren,
      ...messagingChildren
    ]
  },

  // ── Bénéficiaire ────────────────────────────────────────────────────────────
  {
    path: 'beneficiaire',
    canActivate: [authGuard],
    loadComponent: shell,
    data: { space: 'beneficiaire' },
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      {
        path: 'dashboard',
        loadComponent: () => import('./views/beneficiaire/dashboard/dashboard.component').then(m => m.DashboardComponent)
      },
      {
        path: 'parcourir',
        runGuardsAndResolvers: 'always',
        loadComponent: () => import('./views/beneficiaire/parcourir/parcourir.component').then(m => m.ParcourirComponent)
      },
      {
        path: 'mes-demandes',
        loadComponent: () => import('./views/beneficiaire/mes-demandes/mes-demandes.component').then(m => m.MesDemandesComponent)
      },
      {
        path: 'creer-demande',
        loadComponent: () => import('./views/beneficiaire/creer-demande/creer-demande.component').then(m => m.CreerDemandeComponent)
      },
      ...sharedChildren,
      ...messagingChildren
    ]
  },

  // ── New member (no role chosen yet) ─────────────────────────────────────────
  {
    path: 'user',
    canActivate: [authGuard],
    loadComponent: shell,
    data: { space: 'user' },
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      {
        path: 'dashboard',
        loadComponent: () => import('./views/user/dashboard/dashboard.component').then(m => m.DashboardComponent)
      },
      ...sharedChildren
    ]
  },

  { path: '**', redirectTo: '' }
];
