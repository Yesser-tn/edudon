import { DateFrPipe, TranslatePipe } from '../../../_i18n/t.pipe';
import { tr } from '../../../_i18n/i18n.service';
import { CategoryPipe } from '../../../_i18n/cat.pipe';
import { Component, computed, inject } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { tap } from 'rxjs';

import { Router } from '@angular/router';
import { DonService } from '../../../_services/don.service';
import { DemandeService } from '../../../_services/demande.service';
import { Remerciement, RemerciementService } from '../../../_services/remerciement.service';
import { timeAgo } from '../../../_helpers/time-ago';

@Component({
    selector: 'app-dashboard',
    imports: [CategoryPipe, TranslatePipe, DateFrPipe],
    templateUrl: './dashboard.component.html',
    styleUrl: './dashboard.component.css'
})
export class DashboardComponent {
  private donService = inject(DonService);
  private demandeService = inject(DemandeService);
  private remerciementService = inject(RemerciementService);
  private router = inject(Router);


  private dons = rxResource({ stream: () => this.donService.getMesDons() });
  private mesDons = computed<any[]>(() => this.dons.hasValue() ? this.dons.value() : []);
  private countBy = (statut: string) => this.mesDons().filter(d => d.statut === statut).length;

  totalDons = computed(() => this.mesDons().length);
  donsApprouves = computed(() => this.countBy('DISPONIBLE'));
  enAttente = computed(() => this.countBy('EN_ATTENTE'));
  donsAssignes = computed(() => this.countBy('ASSIGNE'));
  recentDons = computed(() => this.mesDons().slice(0, 4));
  loading = this.dons.isLoading;

  private thanks = rxResource({
    stream: () => this.remerciementService.recus().pipe(
      // Shown here, so they are no longer new (the badge stays visible for this visit).
      tap(list => { if (list.some(r => !r.lu)) this.remerciementService.marquerLus().subscribe(); })
    )
  });
  remerciements = computed<Remerciement[]>(() => this.thanks.hasValue() ? this.thanks.value() : []);

  private pending = rxResource({ stream: () => this.demandeService.getPendingCount() });
  pendingDemandes = computed(() => (this.pending.hasValue() ? this.pending.value() : 0) ?? 0);

  ago(date: string): string {
    return timeAgo(date);
  }

  navigateTo(path: string) {
    this.router.navigate([path]);
  }

  getStatusLabel(statut: string): string {
    return statut ? tr('ds.' + statut) : '';
  }
}
