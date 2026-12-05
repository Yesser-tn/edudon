import { Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { ToastrService } from 'ngx-toastr';
import { IconComponent } from '../../../_shared/icon/icon.component';
import { RemerciementAdmin, RemerciementService } from '../../../_services/remerciement.service';

/**
 * Thank-you notes beneficiaries left to donors. Notes the beneficiary agreed to share appear,
 * without their name, on the welcome page: the admin can take one off it.
 */
@Component({
    selector: 'app-admin-remerciements',
    imports: [CommonModule, IconComponent],
    templateUrl: './remerciements.component.html',
    styleUrls: ['../signalements/signalements.component.css', './remerciements.component.css']
})
export class RemerciementsComponent {
  private service = inject(RemerciementService);
  private toastr = inject(ToastrService);

  private res = rxResource({ stream: () => this.service.tous() });
  items = computed<RemerciementAdmin[]>(() => this.res.hasValue() ? this.res.value() : []);
  loading = this.res.isLoading;
  busyId = signal<number | null>(null);

  load(): void {
    this.res.reload();
  }

  publicCount = computed(() => this.items().filter(i => i.publicConsent && !i.masque).length);

  toggle(item: RemerciementAdmin): void {
    this.busyId.set(item.id);
    this.service.masquer(item.id, !item.masque).subscribe({
      next: updated => {
        this.res.value.update(list => (list ?? []).map(i => i.id === updated.id ? updated : i));
        this.busyId.set(null);
      },
      error: err => {
        this.busyId.set(null);
        this.toastr.error(err.error?.message || 'Action impossible pour le moment');
      }
    });
  }
}
