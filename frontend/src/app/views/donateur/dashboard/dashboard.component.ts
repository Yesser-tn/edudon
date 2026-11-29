import { DateFrPipe, TranslatePipe } from '../../../_i18n/t.pipe';
import { tr } from '../../../_i18n/i18n.service';
import { CategoryPipe } from '../../../_i18n/cat.pipe';
import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { DonService } from '../../../_services/don.service';
import { DemandeService } from '../../../_services/demande.service';
import { Remerciement, RemerciementService } from '../../../_services/remerciement.service';
import { timeAgo } from '../../../_helpers/time-ago';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, CategoryPipe, TranslatePipe, DateFrPipe],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.css'
})
export class DashboardComponent implements OnInit {

  totalDons = 0;
  donsApprouves = 0;
  enAttente = 0;
  donsAssignes = 0;
  pendingDemandes = 0;
  recentDons: any[] = [];
  remerciements: Remerciement[] = [];
  loading = true;

  constructor(
    private donService: DonService,
    private demandeService: DemandeService,
    private remerciementService: RemerciementService,
    private router: Router
  ) {}

  ngOnInit() {
    this.loadAll();
  }

 loadAll() {
  this.loading = true;

  this.donService.getMesDons().subscribe({
    next: (dons) => {
      this.totalDons = dons.length;
      this.donsApprouves = dons.filter((d: any) => d.statut === 'DISPONIBLE').length;
      this.enAttente = dons.filter((d: any) => d.statut === 'EN_ATTENTE').length;
      this.donsAssignes = dons.filter((d: any) => d.statut === 'ASSIGNE').length;
      this.recentDons = dons.slice(0, 4);
      this.loading = false;
    },
    error: () => this.loading = false
  });



  this.remerciementService.recus().subscribe({
    next: (list) => {
      this.remerciements = list;
      // Shown here, so they are no longer new (the badge stays visible for this visit).
      if (list.some(r => !r.lu)) this.remerciementService.marquerLus().subscribe();
    },
    error: () => this.remerciements = []
  });

  this.demandeService.getPendingCount().subscribe({
    next: (pending) => this.pendingDemandes = pending ?? 0,
    error: () => this.pendingDemandes = 0
  });
}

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
