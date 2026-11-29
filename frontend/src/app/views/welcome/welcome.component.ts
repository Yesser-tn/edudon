import { CategoryPipe } from '../../_i18n/cat.pipe';
import {
  Component,
  OnInit,
  OnDestroy,
  HostListener,
  AfterViewInit
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';

import { IconComponent } from '../../_shared/icon/icon.component';
import { Impact, ImpactActivite, PublicService } from '../../_services/public.service';
import { RemerciementPublic, RemerciementService } from '../../_services/remerciement.service';
import { timeAgo } from '../../_helpers/time-ago';
import { TranslatePipe } from '../../_i18n/t.pipe';
import { LangSwitchComponent } from '../../_i18n/lang-switch.component';
import { I18nService, currentLocale } from '../../_i18n/i18n.service';

type CounterKey = 'donsPublies' | 'remisesTerminees' | 'famillesAidees' | 'membres';
const COUNTERS: CounterKey[] = ['donsPublies', 'remisesTerminees', 'famillesAidees', 'membres'];
/** The public figures change slowly; refresh the feed once a minute while the page is open. */
const REFRESH_MS = 60_000;

@Component({
  selector: 'app-welcome',
  standalone: true,
  imports: [CommonModule, RouterModule, IconComponent, TranslatePipe, LangSwitchComponent, CategoryPipe],
  templateUrl: './welcome.component.html',
  styleUrls: ['./welcome.component.css']
})
export class WelcomeComponent implements OnInit, AfterViewInit, OnDestroy {

  isScrolled    = false;
  mobileMenuOpen = false;
  logoSrc = 'assets/images/logo.png';

  /** Real figures from the server (null until loaded or if the server is unreachable). */
  impact: Impact | null = null;
  /** What the counters currently display (animated up to the real figures). */
  /** Thank-you notes families agreed to share (anonymous). */
  mercis: RemerciementPublic[] = [];
  shown: Record<CounterKey, number> = { donsPublies: 0, remisesTerminees: 0, famillesAidees: 0, membres: 0 };

  private revealObserver!: IntersectionObserver;
  private counterObserver!: IntersectionObserver;
  private statsVisible = false;
  private countersAnimated = false;
  private refreshTimer?: ReturnType<typeof setInterval>;

  constructor(private publicService: PublicService, private remerciementService: RemerciementService,
              public i18n: I18nService) {}

  // ── Lifecycle ─────────────────────────────────────────────────

  ngOnInit(): void {
    this.loadImpact();
    this.remerciementService.publics().subscribe({
      next: list => this.mercis = list.slice(0, 3),
      error: () => this.mercis = []
    });
    this.refreshTimer = setInterval(() => this.loadImpact(), REFRESH_MS);
  }

  ngAfterViewInit(): void {
    this.initRevealObserver();
    this.initCounterObserver();
  }

  ngOnDestroy(): void {
    this.revealObserver?.disconnect();
    this.counterObserver?.disconnect();
    clearInterval(this.refreshTimer);
  }

  // ── Live figures ──────────────────────────────────────────────

  private loadImpact(): void {
    this.publicService.getImpact().subscribe({
      next: data => {
        this.impact = data;
        if (this.countersAnimated) {
          COUNTERS.forEach(k => this.shown[k] = data[k]);   // later refreshes: no replay
        } else {
          this.maybeRunCounters();
        }
      },
      error: () => { /* the page still reads well without figures */ }
    });
  }

  /** Share of offered items that already reached a family, in %. */
  get tauxRemise(): number {
    const i = this.impact;
    return i && i.donsPublies > 0 ? Math.round((i.remisesTerminees / i.donsPublies) * 100) : 0;
  }

  get hasActivity(): boolean {
    return !!this.impact && this.impact.activite.length > 0;
  }

  formatCount(n: number): string {
    return n.toLocaleString(currentLocale());
  }

  /** Governorate name in the current language (values from the API are French). */
  gov(region: string | null | undefined): string {
    if (!region) return '';
    const key = 'gov.' + region;
    const label = this.i18n.t(key);
    return label === key ? region : label;
  }

  /** "Publier · Modifier · Suivre" -> chips. */
  tags(key: string): string[] {
    return this.i18n.t(key).split(' · ');
  }

  ago(a: ImpactActivite): string {
    return timeAgo(a.date);
  }

  agoDate(date: string): string {
    return timeAgo(date);
  }

  avatarGradient(i: number): string {
    return ['linear-gradient(135deg,#60a5fa,#2563eb)', 'linear-gradient(135deg,#34d399,#059669)',
            'linear-gradient(135deg,#a78bfa,#7c3aed)'][i % 3];
  }

  trackActivite(_: number, a: ImpactActivite): string {
    return a.type + a.date + a.article;
  }

  // ── Scroll detection ──────────────────────────────────────────

  @HostListener('window:scroll')
  onWindowScroll(): void {
    this.isScrolled = window.scrollY > 56;
  }

  // ── Nav helpers ───────────────────────────────────────────────

  toggleMobileMenu(): void { this.mobileMenuOpen = !this.mobileMenuOpen; }
  closeMobileMenu(): void  { this.mobileMenuOpen = false; }

  scrollTo(sectionId: string, event: Event): void {
    event.preventDefault();
    this.closeMobileMenu();
    const el = document.getElementById(sectionId);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  // ── Scroll-reveal ─────────────────────────────────────────────

  private initRevealObserver(): void {
    const opts: IntersectionObserverInit = {
      threshold: 0.14,
      rootMargin: '0px 0px -56px 0px'
    };

    this.revealObserver = new IntersectionObserver((entries) => {
      entries.forEach(e => {
        if (e.isIntersecting) e.target.classList.add('in-view');
      });
    }, opts);

    document.querySelectorAll(
      '.edu-fade-up, .edu-reveal-left, .edu-reveal-right'
    ).forEach(el => this.revealObserver.observe(el));
  }

  // ── Animated counters ─────────────────────────────────────────

  private initCounterObserver(): void {
    this.counterObserver = new IntersectionObserver((entries) => {
      if (entries[0].isIntersecting) {
        this.statsVisible = true;
        this.maybeRunCounters();
      }
    // Any visible part is enough: on phones the section is taller than the screen,
    // so a ratio like 0.5 is never reached and the counters stayed at 0.
    }, { threshold: 0, rootMargin: '0px 0px -15% 0px' });

    const section = document.querySelector('.edu-stats');
    if (section) this.counterObserver.observe(section);
  }

  /** Counts up once both the figures have arrived and the section is on screen. */
  private maybeRunCounters(): void {
    if (this.countersAnimated || !this.statsVisible || !this.impact) return;
    this.countersAnimated = true;
    const target = this.impact;
    const duration = 1800;
    const start = performance.now();
    const easeOutQuart = (t: number) => 1 - Math.pow(1 - t, 4);

    const tick = (now: number) => {
      const progress = Math.min((now - start) / duration, 1);
      COUNTERS.forEach(k => this.shown[k] = Math.floor(easeOutQuart(progress) * target[k]));
      if (progress < 1) requestAnimationFrame(tick);
      else COUNTERS.forEach(k => this.shown[k] = this.impact ? this.impact[k] : target[k]);
    };
    requestAnimationFrame(tick);
  }
}
