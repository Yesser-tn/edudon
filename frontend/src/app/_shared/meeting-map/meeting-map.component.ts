import { AfterViewChecked, Component, effect, ElementRef, OnChanges, OnDestroy, SimpleChanges, ViewChild, inject, input, signal } from '@angular/core';

import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import type * as Leaflet from 'leaflet';

/** Leaflet is loaded the first time a map is opened, not with the Messages screen. */
let leaflet: typeof Leaflet | undefined;
let loadingLeaflet: Promise<typeof Leaflet> | undefined;
function loadLeaflet(): Promise<typeof Leaflet> {
  loadingLeaflet ??= import('leaflet').then(m => (leaflet = (m as any).default ?? m));
  return loadingLeaflet;
}

import { environment } from '../../environments/environment';
import { govLabel, TranslatePipe } from '../../_i18n/t.pipe';
import { I18nService, tr } from '../../_i18n/i18n.service';
import { IconComponent } from '../icon/icon.component';
import { distanceKm, formatDistance, regionCenter } from '../../_helpers/regions';

interface Position { lat: number; lng: number; updatedAt: string; }
interface Meeting {
  enabled: boolean;
  me: Position | null;
  other: Position | null;
  otherName: string;
  myRegion: string | null;
  otherRegion: string | null;
  articleRegion: string | null;
  distanceKm: number | null;
}

type Point = [number, number];
interface Route { km: number; minutes: number; path: Point[]; }

/** Public OSRM server (OpenStreetMap data, no key). Point this at our own server if traffic grows. */
const ROUTING_URL = 'https://router.project-osrm.org/route/v1/driving';
/** Within this distance of the governorate centre, someone counts as being in their region. */
const SAME_REGION_KM = 60;
const MIN_ROUTE_KM = 2;
/** Desktop browsers may guess from the IP address, which can land in another city. */
const MAX_ACCURACY_M = 10000;

/**
 * Small map in an accepted conversation: where each person is (only if they chose
 * to share), the distance between them, and a link to get directions.
 */
@Component({
    selector: 'app-meeting-map',
    imports: [FormsModule, IconComponent, TranslatePipe],
    templateUrl: './meeting-map.component.html',
    styleUrl: './meeting-map.component.css'
})
export class MeetingMapComponent implements OnChanges, AfterViewChecked, OnDestroy {
  private http = inject(HttpClient);


  readonly chatId = input.required<number>();

  @ViewChild('mapEl') mapEl?: ElementRef<HTMLDivElement>;

  meeting = signal<Meeting | null>(null);
  open = signal(false);
  approximate = signal(true);      // share a position rounded to ~1 km by default
  locating = signal(false);
  error = signal('');

  private map?: Leaflet.Map;
  private layer?: Leaflet.LayerGroup;
  private needsDraw = false;
  private poll: any = null;
  private route?: Route;
  private routeKey = '';
  private routeAbort?: AbortController;
  private viewKey = '';

  constructor() {
    const i18n = inject(I18nService);

    effect(() => { i18n.lang(); this.needsDraw = true; });
  }

  private get url(): string {
    return `${environment.apiUrl}/chats/${this.chatId()}/positions`;
  }

  // ── Lifecycle ─────────────────────────────────────────────────────────────

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['chatId']) {
      this.abortRoute();
      this.destroyMap();
      this.meeting.set(null);
      this.error.set('');
      this.load();
    }
  }

  ngAfterViewChecked(): void {
    if (this.open() && this.needsDraw && this.mapEl) {
      this.needsDraw = false;
      this.draw();
    }
  }

  ngOnDestroy(): void {
    this.stopPolling();
    this.abortRoute();
    this.destroyMap();
  }

  // ── Data ──────────────────────────────────────────────────────────────────

  load(): void {
    const chatIdValue = this.chatId();
    if (!chatIdValue) return;
    const chatId = chatIdValue;
    this.http.get<Meeting>(this.url).subscribe({
      // A late answer for another conversation must not show that person's place here.
      next: (m) => { if (chatId === this.chatId()) this.apply(m); },
      error: () => {}   // the panel simply stays in its previous state
    });
  }

  private apply(m: Meeting): void {
    this.meeting.set(m);
    this.needsDraw = true;
    if (this.open()) this.loadRoute();
  }

  toggle(): void {
    this.open.set(!this.open());
    if (this.open()) {
      this.needsDraw = true;
      this.load();
      this.startPolling();
    } else {
      this.stopPolling();
      this.destroyMap();
    }
  }

  /** Asks the browser for the position; nothing is sent unless the user clicked. */
  share(): void {
    this.error.set('');
    if (!('geolocation' in navigator)) {
      this.error.set(tr('map.noGeo'));
      return;
    }
    this.locating.set(true);
    const chatId = this.chatId(), url = this.url;   // the user may open another conversation meanwhile
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (chatId !== this.chatId()) { this.locating.set(false); return; }
        if (pos.coords.accuracy > MAX_ACCURACY_M) {
          this.locating.set(false);
          this.error.set(tr('map.imprecise'));
          return;
        }
        let { latitude: lat, longitude: lng } = pos.coords;
        if (this.approximate()) {         // ~1 km: enough to plan, without revealing an address
          lat = Math.round(lat * 100) / 100;
          lng = Math.round(lng * 100) / 100;
        }
        this.http.put<Meeting>(url, { lat, lng }).subscribe({
          next: (m) => { this.locating.set(false); if (chatId !== this.chatId()) return; this.apply(m); if (!this.open()) this.toggle(); },
          error: (err) => { this.locating.set(false); this.error.set(err.error?.message || tr('map.saveErr')); }
        });
      },
      (err) => {
        this.locating.set(false);
        this.error.set(err.code === err.PERMISSION_DENIED
          ? tr('map.denied')
          : tr('map.noPos'));
      },
      { enableHighAccuracy: !this.approximate(), timeout: 10000, maximumAge: 60000 }
    );
  }

  remove(): void {
    const chatId = this.chatId();
    this.http.delete<Meeting>(this.url).subscribe({
      next: (m) => { if (chatId === this.chatId()) this.apply(m); },
      error: (err) => this.error.set(err.error?.message || tr('map.removeErr'))
    });
  }

  // ── What to display ───────────────────────────────────────────────────────

  /** A point for each person: the shared position, or else the centre of their region. */
  private points(): { me: Point | null; other: Point | null; meExact: boolean; otherExact: boolean } {
    const m = this.meeting()!;
    const me = m.me ? [m.me.lat, m.me.lng] as Point : regionCenter(m.myRegion);
    const other = m.other ? [m.other.lat, m.other.lng] as Point : regionCenter(m.otherRegion);
    return { me, other, meExact: !!m.me, otherExact: !!m.other };
  }

  /**
   * Both in one governorate and at least one exact place unknown: the region centre is not
   * where that person is, so a route or a distance to it would be wrong.
   */
  private get sameRegionOnly(): boolean {
    const m = this.meeting();
    if (!m || (m.me && m.other) || !m.myRegion || m.myRegion !== m.otherRegion) return false;
    const center = regionCenter(m.myRegion);
    const shared = m.me || m.other;
    // Someone who shared a position far away is not in their region today.
    return !!center && (!shared || distanceKm(center, [shared.lat, shared.lng]) <= SAME_REGION_KM);
  }

  get summary(): string {
    const m = this.meeting();
    if (!m) return '';
    if (this.sameRegionOnly) return tr('map.same', { r: govLabel(m.myRegion) });
    const p = this.points();
    if (!p.me || !p.other) return tr('map.unknown');
    const exact = p.meExact && p.otherExact;
    if (this.route) {
      const text = tr('map.road', { km: formatDistance(this.route.km), t: this.formatDuration(this.route.minutes) });
      return exact ? text : tr('map.est', { s: text });
    }
    if (exact && m.distanceKm != null) return tr('map.between', { km: formatDistance(m.distanceKm) });
    return tr('map.est', { s: formatDistance(distanceKm(p.me, p.other)) });
  }

  get detail(): string {
    const m = this.meeting();
    if (!m) return '';
    if (m.me && m.other) {
      return tr(this.route ? 'map.dRoute' : 'map.dLine');
    }
    if (this.sameRegionOnly) {
      if (m.me) return tr('map.dWait', { name: m.otherName });
      if (m.other) return tr('map.dShare', { name: m.otherName });
      return tr('map.dBoth');
    }
    if (m.me) return tr('map.dEstWait', { name: m.otherName });
    if (m.other) return tr('map.dShare', { name: m.otherName });
    return tr('map.dEst');
  }

  /** The item can be kept somewhere else than where the donor lives: say so instead of moving their pin. */
  get articleNote(): string {
    const m = this.meeting();
    if (!m?.articleRegion || m.articleRegion === m.myRegion && m.articleRegion === m.otherRegion) return '';
    return tr('map.item', { r: govLabel(m.articleRegion) });
  }

  private formatDuration(minutes: number): string {
    const total = Math.max(1, Math.round(minutes));
    if (total < 60) return tr('unit.min', { n: total });
    const rest = total % 60;
    const h = Math.floor(total / 60);
    return rest ? tr('unit.hm', { h, m: String(rest).padStart(2, '0') }) : tr('unit.h', { h });
  }

  /** Google Maps directions, opened only when the user clicks. */
  get directionsUrl(): string | null {
    const m = this.meeting();
    if (!m?.me || !m.other) return null;
    return `https://www.google.com/maps/dir/?api=1&origin=${m.me.lat},${m.me.lng}&destination=${m.other.lat},${m.other.lng}`;
  }

  // ── Map ───────────────────────────────────────────────────────────────────

  private draw(): void {
    const meeting = this.meeting();
    if (!this.mapEl || !meeting) return;
    if (!leaflet) {
      loadLeaflet().then(() => { if (this.open()) this.draw(); });
      return;
    }
    const L = leaflet;
    if (!this.map) {
      this.map = L.map(this.mapEl.nativeElement, { zoomControl: true, attributionControl: true, scrollWheelZoom: false });
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 18,
        attribution: tr('map.credit')
      }).addTo(this.map);
      this.layer = L.layerGroup().addTo(this.map);
    }
    this.layer!.clearLayers();

    const p = this.points();
    const same = this.sameRegionOnly;
    const name = this.escape(meeting.otherName || tr('map.other'));
    const bounds = L.latLngBounds([]);

    const pin = (pt: Point, exact: boolean, label: string, cls: string) => {
      bounds.extend(pt);
      L.marker(pt, {
        icon: L.divIcon({
          className: '',
          html: `<div class="mm-pin mm-pin--${cls}${exact ? '' : ' mm-pin--approx'}"><span dir="auto">${label}</span></div>`,
          iconSize: [0, 0]
        })
      }).addTo(this.layer!);
    };
    const area = (pt: Point, color: string) => {
      L.circle(pt, { radius: 12000, color, weight: 1, fillOpacity: 0.08, dashArray: '4 4' }).addTo(this.layer!);
      bounds.extend(L.latLng(pt).toBounds(24000));
    };

    if (same && !p.meExact && !p.otherExact) {
      // Same place on the map: one shared pin, otherwise one would hide the other.
      area(p.me!, '#2e7d32');
      pin(p.me!, false, tr('map.both', { name }), 'me');
    } else if (same) {
      // Only one place is known: the other person is somewhere in the circled region, not at a pin.
      area(regionCenter(meeting.myRegion)!, p.meExact ? '#1d4ed8' : '#2e7d32');
      if (p.meExact) pin(p.me!, true, tr('map.you'), 'me'); else pin(p.other!, true, name, 'other');
    } else if (p.meExact && p.otherExact && distanceKm(p.me!, p.other!) < 0.1) {
      pin(p.me!, true, tr('map.both', { name }), 'me');   // same spot once rounded
    } else {
      if (p.me) { if (!p.meExact) area(p.me, '#2e7d32'); pin(p.me, p.meExact, tr('map.you'), 'me'); }
      if (p.other) { if (!p.otherExact) area(p.other, '#1d4ed8'); pin(p.other, p.otherExact, name, 'other'); }
    }

    if (p.me && p.other && !same) {
      const exact = p.meExact && p.otherExact;
      if (this.route) {
        const path = this.route.path;
        L.polyline(path, { color: '#fff', weight: 8, opacity: 0.9 }).addTo(this.layer!);
        L.polyline(path, { color: '#1d4ed8', weight: 4, opacity: exact ? 0.95 : 0.7, dashArray: exact ? undefined : '8 8' }).addTo(this.layer!);
        // The route starts at the nearest road: join it to each pin.
        for (const link of [[p.me, path[0]], [path[path.length - 1], p.other]]) {
          L.polyline(link, { color: '#475569', weight: 2, opacity: 0.7, dashArray: '2 6' }).addTo(this.layer!);
        }
        path.forEach(pt => bounds.extend(pt));
      } else {
        L.polyline([p.me, p.other], { color: '#475569', weight: 2, opacity: 0.7, dashArray: '6 6' }).addTo(this.layer!);
      }
    }

    this.map.invalidateSize();
    // Refit only when something changed, so the refresh never undoes the user's pan or zoom.
    const view = JSON.stringify([p, !!this.route]);
    if (view === this.viewKey) return;
    this.viewKey = view;
    if (bounds.isValid()) this.map.fitBounds(bounds, { padding: [40, 40], maxZoom: p.meExact && p.otherExact ? 16 : 14, animate: false });
    else this.map.setView([34.0, 9.5], 6);   // whole of Tunisia
  }

  /**
   * Looks up the road between the two points. Positions leave the app rounded to ~1 km,
   * without account data or referrer, and only while the map is open.
   */
  private loadRoute(): void {
    if (!this.meeting()?.enabled) return;
    const p = this.points();
    const round = (pt: Point) => `${pt[1].toFixed(2)},${pt[0].toFixed(2)}`;   // OSRM expects lng,lat
    // Closer than the rounding, a route would be meaningless.
    const wanted = p.me && p.other && !this.sameRegionOnly && distanceKm(p.me, p.other) >= MIN_ROUTE_KM
      ? `${round(p.me)};${round(p.other)}` : '';
    if (wanted === this.routeKey) return;
    this.abortRoute();
    this.routeKey = wanted;
    if (!wanted) return;

    const ctrl = this.routeAbort = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 10000);
    // Plain fetch: the HttpClient interceptor would attach the login token.
    fetch(`${ROUTING_URL}/${wanted}?overview=full&geometries=geojson`, {
      signal: ctrl.signal, credentials: 'omit', referrerPolicy: 'no-referrer'
    })
      .then(r => r.ok ? r.json() : Promise.reject(r.status))
      .then(body => {
        if (this.routeAbort !== ctrl) return;
        const r = body.routes?.[0];
        if (!r || r.geometry.coordinates.length < 2) return;
        this.route = {
          km: r.distance / 1000,
          minutes: r.duration / 60,
          path: r.geometry.coordinates.map((c: number[]) => [c[1], c[0]] as Point)
        };
        this.needsDraw = true;
      })
      .catch(() => {
        // Straight line meanwhile; the next refresh tries again.
        if (this.routeAbort === ctrl) this.routeKey = '';
      })
      .finally(() => clearTimeout(timer));
  }

  private abortRoute(): void {
    const ctrl = this.routeAbort;
    this.routeAbort = undefined;
    ctrl?.abort();
    this.route = undefined;
    this.routeKey = '';
  }

  private destroyMap(): void {
    this.map?.remove();
    this.map = undefined;
    this.layer = undefined;
    this.viewKey = '';
  }

  private startPolling(): void {
    this.stopPolling();
    this.poll = setInterval(() => { if (!document.hidden) this.load(); }, 20000);
  }

  private stopPolling(): void {
    if (this.poll) clearInterval(this.poll);
    this.poll = null;
  }

  private escape(text: string): string {
    return text.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
  }
}
