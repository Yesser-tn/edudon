import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ToastrService } from 'ngx-toastr';
import { IconComponent } from '../../../_shared/icon/icon.component';
import { RemerciementAdmin, RemerciementService } from '../../../_services/remerciement.service';

/**
 * Thank-you notes families left to donors. Notes the family agreed to share appear,
 * without their name, on the welcome page: the admin can take one off it.
 */
@Component({
  selector: 'app-admin-remerciements',
  standalone: true,
  imports: [CommonModule, IconComponent],
  templateUrl: './remerciements.component.html',
  styleUrls: ['../signalements/signalements.component.css', './remerciements.component.css']
})
export class RemerciementsComponent implements OnInit {
  items: RemerciementAdmin[] = [];
  loading = true;
  busyId: number | null = null;

  constructor(private service: RemerciementService, private toastr: ToastrService) {}

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading = true;
    this.service.tous().subscribe({
      next: list => { this.items = list; this.loading = false; },
      error: () => { this.items = []; this.loading = false; }
    });
  }

  get publicCount(): number {
    return this.items.filter(i => i.publicConsent && !i.masque).length;
  }

  toggle(item: RemerciementAdmin): void {
    this.busyId = item.id;
    this.service.masquer(item.id, !item.masque).subscribe({
      next: updated => {
        this.items = this.items.map(i => i.id === updated.id ? updated : i);
        this.busyId = null;
      },
      error: err => {
        this.busyId = null;
        this.toastr.error(err.error?.message || 'Action impossible pour le moment');
      }
    });
  }
}
