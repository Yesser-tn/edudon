import { Component, OnInit, inject, signal } from '@angular/core';

import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { ToastrService } from 'ngx-toastr';
import { environment } from '../../../environments/environment';
import { apiMessage } from '../../../_helpers/api-message';
import { decodeToken } from '../../../_helpers/jwt';
import { GOUVERNORATS } from '../../../_helpers/regions';
import { currentLocale, I18nService, LANGS, tr } from '../../../_i18n/i18n.service';
import { DateFrPipe, GovPipe, TranslatePipe } from '../../../_i18n/t.pipe';
import { AuthService } from '../../../_services/auth.service';
import { IconComponent } from '../../../_shared/icon/icon.component';

interface Profile {
  id: number; nom: string; prenom: string; email: string;
  telephone: string | null; region: string | null; dateNaissance: string | null; createdAt: string | null;
}
interface ProfileForm { nom: string; prenom: string; telephone: string; region: string; dateNaissance: string; }

@Component({
    selector: 'app-profile',
    imports: [FormsModule, IconComponent, TranslatePipe, GovPipe, DateFrPipe],
    templateUrl: './profile.component.html',
    styleUrls: ['./profile.component.css']
})
export class ProfileComponent implements OnInit {
  private http = inject(HttpClient);
  private toastr = inject(ToastrService);
  private auth = inject(AuthService);
  i18n = inject(I18nService);


  readonly langs = LANGS;
  readonly today = new Date().toLocaleDateString('en-CA');   // yyyy-mm-dd, local day

  profile = signal<Profile | null>(null);
  loadError = signal(false);

  /** A copy while editing (null = reading), so cancelling leaves nothing behind. */
  form = signal<ProfileForm | null>(null);
  tried = signal(false);
  saving = signal(false);
  error = signal('');

  pwdOpen = signal(false);
  pwd = { old: '', next: '', again: '' };
  show = signal(false);
  pwdSaving = signal(false);
  pwdError = signal('');

  ngOnInit(): void { this.loadProfile(); }

  loadProfile(): void {
    this.loadError.set(false);
    this.http.get<Profile>(`${environment.apiUrl}/users/me`).subscribe({
      next: p => this.profile.set(p),
      error: () => this.loadError.set(true)
    });
  }

  // ── Information ───────────────────────────────────────────────────────────

  startEdit(): void {
    const p = this.profile()!;
    this.form.set({ nom: p.nom ?? '', prenom: p.prenom ?? '', telephone: p.telephone ?? '', region: p.region ?? '', dateNaissance: p.dateNaissance ?? '' });
    this.tried.set(false);
    this.error.set('');
    setTimeout(() => document.getElementById('pf-prenom')?.focus());
  }

  cancelEdit(): void {
    this.form.set(null);
  }

  saveProfile(): void {
    const f = this.form();
    if (!f || this.saving()) return;
    this.tried.set(true);
    if (!f.nom.trim() || !f.prenom.trim() || !this.phoneOk) {
      setTimeout(() => document.querySelector<HTMLElement>('.pf [aria-invalid="true"]')?.focus());
      return;
    }
    this.saving.set(true);
    this.error.set('');
    const body = { ...f, telephone: f.telephone.trim() || null, region: f.region || null, dateNaissance: f.dateNaissance || null };
    this.http.put<Profile>(`${environment.apiUrl}/users/update-profile`, body, { observe: 'response' }).subscribe({
      next: res => {
        this.saving.set(false);
        this.profile.set(res.body);
        const token = res.headers.get('X-Session-Token');
        if (token) { localStorage.setItem('token', token); this.auth.notifyAuthChange(); }
        this.form.set(null);
        this.toastr.success(tr('prof.saved'));
      },
      error: err => { this.saving.set(false); this.error.set(apiMessage(err, 'prof.saveErr')); }
    });
  }

  /** Optional, but 8 digits when given (with or without +216). A number already saved is left alone. */
  get phoneOk(): boolean {
    const t = this.form()?.telephone.trim() ?? '';
    return !t || t === (this.profile()?.telephone ?? '') || /^(\+?216|00216)?\d{8}$/.test(t.replace(/[\s.-]/g, ''));
  }

  get nameChanged(): boolean {
    const f = this.form(), p = this.profile();
    return !!f && (f.nom.trim() !== p?.nom || f.prenom.trim() !== p?.prenom);
  }

  get missing(): string[] {
    const p = this.profile();
    return [!p?.region && 'prof.region', !p?.telephone && 'prof.phone', !p?.dateNaissance && 'prof.birth'].filter((k): k is string => !!k);
  }

  /** Governorates, plus the current value when an older profile used free text. */
  get regionOptions(): readonly string[] {
    const current = this.profile()?.region;
    return current && !GOUVERNORATS.includes(current) ? [current, ...GOUVERNORATS] : GOUVERNORATS;
  }

  // ── Password (same rules as the server) ───────────────────────────────────

  openPassword(): void {
    this.pwdOpen.set(true);
    this.pwd = { old: '', next: '', again: '' };
    this.show.set(false);
    this.pwdError.set('');
    setTimeout(() => document.getElementById('pf-old')?.focus());
  }

  get hasLetter(): boolean { return /[A-Za-z]/.test(this.pwd.next); }
  get hasDigit(): boolean { return /\d/.test(this.pwd.next); }
  get mismatch(): boolean { return !!this.pwd.again && !this.pwd.next.startsWith(this.pwd.again); }
  get pwdValid(): boolean {
    return !!this.pwd.old && this.pwd.next.length >= 8 && this.hasLetter && this.hasDigit && this.pwd.next === this.pwd.again;
  }

  changePassword(): void {
    if (!this.pwdValid || this.pwdSaving()) return;
    this.pwdSaving.set(true);
    this.pwdError.set('');
    this.http.post(`${environment.apiUrl}/users/changer-mot-de-passe`, {
      ancienMotDePasse: this.pwd.old, nouveauMotDePasse: this.pwd.next
    }, { observe: 'response' }).subscribe({
      next: res => {
        // Other devices are signed out; this one goes on with its new session.
        const token = res.headers.get('X-Session-Token');
        if (token) localStorage.setItem('token', token);
        this.pwdSaving.set(false);
        this.pwdOpen.set(false);
        this.pwd = { old: '', next: '', again: '' };
        this.toastr.success(tr('prof.passOk'));
      },
      error: err => { this.pwdSaving.set(false); this.pwdError.set(apiMessage(err, 'prof.passErr')); }
    });
  }

  // ── Header ────────────────────────────────────────────────────────────────

  /** The current space, read from the session. */
  get role(): string {
    const role = String(decodeToken(localStorage.getItem('token') ?? '')?.role ?? '');
    return role.includes('ADMIN') ? 'nav.roleAdmin' : role.includes('DONATEUR') ? 'nav.roleDonor'
      : role.includes('BENEFICIAIRE') ? 'nav.roleFamily' : 'nav.roleUser';
  }

  get isAdmin(): boolean { return this.role === 'nav.roleAdmin'; }
  get initials(): string { return ((this.profile()?.prenom?.[0] ?? '') + (this.profile()?.nom?.[0] ?? '')).toUpperCase(); }

  get memberSince(): string {
    const p = this.profile();
    return p?.createdAt ? new Date(p.createdAt).toLocaleDateString(currentLocale(), { month: 'long', year: 'numeric' }) : '';
  }
}
