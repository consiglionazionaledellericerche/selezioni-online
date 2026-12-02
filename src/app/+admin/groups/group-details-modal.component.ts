import { Component, OnInit, inject } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { ModalRef } from '../../shared/modal/modal.service';
import { AdminService, Authority } from '../admin.service';

/**
 * Dettagli di un gruppo o di un utente (azione "visualizza" del legacy): proprietà principali e, per i gruppi,
 * gli utenti che ne fanno parte (anche attraverso sottogruppi).
 */
@Component({
  selector: 'app-group-details-modal',
  standalone: true,
  imports: [TranslatePipe],
  template: `
    <div class="modal-header">
      <h2 class="modal-title h5 no_toc">{{ authority.attr.displayName }}</h2>
      <button type="button" class="btn-close" [attr.aria-label]="'layout.close' | translate" (click)="modalRef.hide()">
        <svg class="icon"><use href="/bootstrap-italia/dist/svg/sprites.svg#it-close"></use></svg>
      </button>
    </div>
    <div class="modal-body pt-3">
      <dl class="row small mb-3">
        @for (row of rows; track row.label) {
          <dt class="col-sm-4 text-secondary fw-normal">{{ row.label | translate }}</dt>
          <dd class="col-sm-8 text-break">{{ row.value }}</dd>
        }
      </dl>
      @if (isGroup) {
        <h3 class="h6">{{ 'admin.groups.allMembers' | translate }}@if (members) { <span class="text-secondary"> ({{ members.length }})</span> }</h3>
        @if (!members) {
          <p class="small text-secondary">{{ 'layout.loading' | translate }}</p>
        } @else if (!members.length) {
          <p class="small text-secondary">{{ 'no_item' | translate }}</p>
        } @else {
          <div class="members small">
            @for (member of members; track member) { <span class="badge badge-outline-secondary me-1 mb-1">{{ member }}</span> }
          </div>
        }
      }
    </div>
    <div class="modal-footer">
      <button type="button" class="btn btn-outline-primary" (click)="modalRef.hide()">{{ 'layout.close' | translate }}</button>
    </div>
  `,
  styles: [`.members { max-height: 40vh; overflow-y: auto; }`]
})
export class GroupDetailsModalComponent implements OnInit {
  public authority: Authority;
  public rows: { label: string, value: string }[] = [];
  public members: string[];

  public readonly modalRef = inject(ModalRef);
  private readonly adminService = inject(AdminService);

  get isGroup(): boolean {
    return this.authority.attr.type === 'GROUP';
  }

  ngOnInit(): void {
    const attr = this.authority.attr;
    this.rows = [
      { label: 'admin.groups.displayName', value: attr.displayName },
      { label: this.isGroup ? 'admin.groups.name' : 'admin.users.userName', value: this.isGroup ? attr.fullName : attr.shortName }
    ];
    this.adminService.groupMetadata(attr.id).subscribe(metadata => {
      const properties = (metadata && metadata.properties) || {};
      const extra = this.isGroup ?
        [['admin.groups.details.created', properties['cm:created']], ['admin.groups.details.modified', properties['cm:modified']]] :
        [['admin.users.email', properties['cm:email']], ['admin.users.matricola', properties['cnrperson:matricola']]];
      extra.filter(([, value]) => !!value)
        .forEach(([label, value]) => this.rows.push({ label: label as string, value: this.format(value) }));
    }, () => {});
    if (this.isGroup) {
      this.adminService.groupMembers(attr.fullName).subscribe(members => this.members = (members || []).sort(),
        () => this.members = []);
    }
  }

  private format(value: any): string {
    if (value && typeof value === 'object' && value.iso8601) {
      return new Date(value.iso8601).toLocaleString();
    }
    const date = typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(value) ? new Date(value) : null;
    return date && !isNaN(date.getTime()) ? date.toLocaleString() : String(value);
  }
}
