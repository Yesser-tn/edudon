import { TestBed } from '@angular/core/testing';
import { Router, UrlTree, provideRouter } from '@angular/router';
import { appEntry } from './app-entry';

/** An unsigned token: the app only reads its payload. */
function token(role: string, expiresInS = 3600): string {
  const b64 = (o: object) => btoa(JSON.stringify(o)).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
  return `${b64({ alg: 'none' })}.${b64({ role, exp: Math.floor(Date.now() / 1000) + expiresInS })}.x`;
}

describe('appEntry (/app, where the installed app opens)', () => {
  const open = (go?: string): string => {
    const result = TestBed.runInInjectionContext(() => appEntry({ queryParams: go ? { go } : {} } as any));
    return TestBed.inject(Router).serializeUrl(result as UrlTree);
  };

  beforeEach(() => TestBed.configureTestingModule({ providers: [provideRouter([])] }));
  afterEach(() => localStorage.removeItem('token'));

  it('sends visitors who are not logged in to the login page', () => {
    localStorage.removeItem('token');
    expect(open()).toBe('/login');
  });

  it('treats an expired session as logged out', () => {
    localStorage.setItem('token', token('DONATEUR', -60));
    expect(open()).toBe('/login');
  });

  it('opens each member on their own dashboard', () => {
    localStorage.setItem('token', token('DONATEUR'));
    expect(open()).toBe('/donateur/dashboard');
    localStorage.setItem('token', token('BENEFICIAIRE'));
    expect(open()).toBe('/beneficiaire/dashboard');
    localStorage.setItem('token', token('ADMIN'));
    expect(open()).toBe('/admin/dashboard');
  });

  it('follows the home-screen shortcuts', () => {
    localStorage.setItem('token', token('BENEFICIAIRE'));
    expect(open('messages')).toBe('/beneficiaire/messages');
    expect(open('notifications')).toBe('/beneficiaire/notifications');
  });

  it('has no conversations for admins: the Messages shortcut opens their dashboard', () => {
    localStorage.setItem('token', token('ADMIN'));
    expect(open('messages')).toBe('/admin/dashboard');
    expect(open('notifications')).toBe('/admin/notifications');
  });
});
