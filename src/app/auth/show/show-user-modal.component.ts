import {Component, Input, TemplateRef, OnInit} from '@angular/core';
import { ModalRef, ModalService } from '../../shared/modal/modal.service';
import { User } from '../model/user.model';
import { Helpers } from '../../common/helpers/helpers';
import { UserService } from '../edit/user.service';

@Component({
  standalone: false,
  selector: 'app-show-user-modal',
  template: `
    
    <span  class="me-1">
      <span *ngIf="label">{{ label | translate }}</span>
      <button class="btn btn-link pt-0 pb-1 ps-1" (click)="openModal(template)"><span class="fw-bold">{{username}}</span></button>
    </span>

    <ng-template #template>
      <div class="modal-header align-items-start">
        <!-- intestazione: iniziali, nome completo e nome utente -->
        <div class="d-flex align-items-center gap-3">
          <span class="user-avatar" aria-hidden="true">{{ initials() }}</span>
          <div>
            <h2 class="modal-title h5 mb-0">{{ fullName() }}</h2>
            <div class="small text-secondary">{{ user.userName }}</div>
          </div>
        </div>
        <button type="button" class="btn-close" [attr.aria-label]="'close' | translate" (click)="modalRef.hide()"></button>
      </div>
      <div class="modal-body">
        <dl class="user-props">
          <ng-container *ngIf="user.codicefiscale">
            <dt>{{ 'user.codicefiscale' | translate }}</dt><dd class="font-monospace">{{ user.codicefiscale }}</dd>
          </ng-container>
          <ng-container *ngIf="user.matricola">
            <dt>{{ 'user.matricola' | translate }}</dt><dd>{{ user.matricola }}</dd>
          </ng-container>
          <ng-container *ngIf="user.getEmail()">
            <dt>{{ 'user.email' | translate }}</dt>
            <dd><a href="mailto:{{ user.getEmail() }}">{{ user.getEmail() }}</a></dd>
          </ng-container>
          <ng-container *ngIf="user.emailesterno">
            <dt>{{ 'user.emailesterno' | translate }}</dt>
            <dd><a href="mailto:{{ user.emailesterno }}">{{ user.emailesterno }}</a></dd>
          </ng-container>
          <ng-container *ngIf="user.mobile">
            <dt>{{ 'user.mobile' | translate }}</dt><dd><a href="tel:{{ user.mobile }}">{{ user.mobile }}</a></dd>
          </ng-container>
        </dl>

        <div *ngIf="groups && user.groups?.length" class="mt-3">
          <h3 class="user-section-title">{{ 'user.groups' | translate }}</h3>
          <div class="d-flex flex-wrap gap-2">
            <span *ngFor="let group of user.groups" class="user-group">
              <app-show-group-members-modal [groupName]="group.itemName" [displayName]="group.displayName"></app-show-group-members-modal>
            </span>
          </div>
        </div>

        <!-- collegamenti alle domande del candidato -->
        <div class="mt-4">
          <h3 class="user-section-title">{{ 'user_applications.title' | translate }}</h3>
          <div class="d-flex flex-wrap gap-2">
            <a class="btn btn-outline-primary btn-sm" [routerLink]="['/applications-user']" [queryParams]="applicationsQuery()"
               (click)="modalRef.hide()">
              <svg class="icon icon-sm icon-primary me-1" aria-hidden="true"><use href="/bootstrap-italia/dist/svg/sprites.svg#it-files"></use></svg>
              {{ 'user_applications.all' | translate }}
            </a>
            <a class="btn btn-sm btn-state btn-state-sent" [routerLink]="['/applications-user']"
               [queryParams]="applicationsQuery('active')" (click)="modalRef.hide()">
              <svg class="icon icon-sm me-1" aria-hidden="true"><use href="/bootstrap-italia/dist/svg/sprites.svg#it-check-circle"></use></svg>
              {{ 'user_applications.sent' | translate }}
            </a>
            <a class="btn btn-sm btn-state btn-state-draft" [routerLink]="['/applications-user']"
               [queryParams]="applicationsQuery('P')" (click)="modalRef.hide()">
              <svg class="icon icon-sm me-1" aria-hidden="true"><use href="/bootstrap-italia/dist/svg/sprites.svg#it-pencil"></use></svg>
              {{ 'user_applications.draft' | translate }}
            </a>
          </div>
        </div>
      </div>
      <div class="modal-footer">
        <button type="button" class="btn btn-outline-primary btn-sm" (click)="modalRef.hide()">{{'close' | translate}}</button>
      </div>
    </ng-template>
  `,
  styles: [`
    .user-avatar { display: inline-flex; align-items: center; justify-content: center; width: 3rem; height: 3rem;
      border-radius: 50%; background: var(--app-primary, #0066cc); color: #fff; font-weight: 700; font-size: 1.1rem; flex: 0 0 auto; }
    .user-props { display: grid; grid-template-columns: max-content 1fr; gap: .5rem 1.25rem; margin: 0; }
    .user-props dt { font-weight: 600; color: #5d7083; font-size: .85rem; align-self: center; }
    .user-props dd { margin: 0; word-break: break-word; }
    .user-section-title { font-size: .75rem; font-weight: 700; text-transform: uppercase; letter-spacing: .05em; color: #5d7083; margin-bottom: .5rem; }
    /* stato delle domande con i colori della lista: inviate verde, in bozza giallo */
    .btn-state { border: 0; box-shadow: inset 0 0 0 2px currentColor; }
    .btn-state-sent { color: #00704a; background: #e8f5ee; }
    .btn-state-sent .icon { fill: #00704a; }
    .btn-state-sent:hover { color: #fff; background: #008055; }
    .btn-state-sent:hover .icon { fill: #fff; }
    .btn-state-draft { color: #8a5a00; background: #fff6df; }
    .btn-state-draft .icon { fill: #b07500; }
    .btn-state-draft:hover { color: #3d2a00; background: #f2c94c; }
    .btn-state-draft:hover .icon { fill: #3d2a00; }
    .user-group { display: inline-flex; padding: .1rem .6rem; border-radius: 999px; background: #e6f0fa; }
    .user-group ::ng-deep .btn { padding: 0 !important; font-size: .85rem; }
  `]
})
export class ShowUserModalComponent {

  @Input() label;
  @Input() username;
  @Input() groups: boolean;
  user: User;
  modalRef: ModalRef;
  constructor(private modalService: ModalService,               
              protected userService: UserService) {}
   
  fullName(): string {
    return [this.user?.lastName, this.user?.firstName].filter(v => !!v).join(' ') || this.username;
  }

  initials(): string {
    const parts = [this.user?.firstName, this.user?.lastName].filter(v => !!v).map(v => String(v).trim()[0]);
    return (parts.join('') || String(this.username || '?')[0]).toUpperCase();
  }

  /** Filtro della lista "Domande dei candidati": per codice fiscale se c'è, altrimenti per nome utente; stato facoltativo. */
  applicationsQuery(status?: string): any {
    const query: any = this.user?.codicefiscale ? { codicefiscale: this.user.codicefiscale } : { user: this.username };
    if (status) {
      query.applicationStatus = status;
    }
    return query;
  }

  openModal(template: TemplateRef<any>) {
    this.userService.getUser(this.username, this.groups).subscribe((user) => {
      this.user = Helpers.buildInstance(user, User);
      this.modalRef = this.modalService.show(template, Object.assign({}, { class: 'modal-md' }));      
    })
    return false;
  }
}
