import { Component, EventEmitter, OnInit, Output } from '@angular/core';
import { ModalRef } from '../../shared/modal/modal.service';
import { TranslateService } from '@ngx-translate/core';
import { Application } from './application.model';
import { ApplicationService } from './application.service';
import { CallService } from '../call/call.service';
import { Call } from '../call/call.model';
import { ApiMessageService, MessageType } from '../api-message.service';

/**
 * Duplica una domanda in un altro bando attivo dello stesso tipo
 * (equivalente dell'azione "duplica" di cool-jconon).
 */
@Component({
  standalone: false,
  selector: 'copy-application',
  template: `
    <div class="modal-header border-bottom align-items-center">
      <h3 class="modal-title text-primary h5 mb-0 d-flex align-items-center gap-2 text-truncate">
        <svg class="icon icon-primary icon-sm" aria-hidden="true"><use href="/assets/bootstrap-italia/svg/sprites.svg#it-copy"></use></svg>
        {{'application.copy_dialog.title' | translate}}
      </h3>
      <span class="ms-auto me-3 small text-secondary text-nowrap">
        {{'application.copy_dialog.from' | translate:{codice: application.call?.codice} }}
      </span>
      <button type="button" class="btn p-0" [attr.aria-label]="'layout.close' | translate" (click)="modalRef.hide()">
        <svg class="icon"><use href="/assets/bootstrap-italia/svg/sprites.svg#it-close-circle"></use></svg>
      </button>
    </div>
    <div class="modal-body pt-3">
      <div class="d-flex align-items-end gap-3 mb-3">
        <div class="search-box flex-grow-1">
          <svg class="icon icon-sm search-icon" aria-hidden="true"><use href="/assets/bootstrap-italia/svg/sprites.svg#it-search"></use></svg>
          <input type="search" class="form-control" [(ngModel)]="filter"
                 [attr.aria-label]="'application.copy_dialog.filter' | translate"
                 [placeholder]="'application.copy_dialog.filter' | translate">
        </div>
        <button type="button" class="btn btn-sm btn-outline-secondary text-nowrap" (click)="toggleSort()"
                [attr.aria-label]="(sortAsc ? 'application.copy_dialog.sort_asc' : 'application.copy_dialog.sort_desc') | translate">
          {{'application.copy_dialog.sort' | translate}}
          <svg class="icon icon-xs ms-1" aria-hidden="true"><use [attr.href]="'/assets/bootstrap-italia/svg/sprites.svg#' + (sortAsc ? 'it-arrow-up' : 'it-arrow-down')"></use></svg>
        </button>
      </div>
      <app-layout-wait [loaded]="calls"></app-layout-wait>
      <div *ngIf="calls && filtered().length === 0" class="alert alert-info" translate>application.copy_dialog.empty</div>
      <div *ngIf="calls && filtered().length" class="call-options" role="radiogroup"
           [attr.aria-label]="'application.copy_dialog.title' | translate">
        <label *ngFor="let call of filtered()" class="call-option" [class.selected]="selected === call">
          <input type="radio" name="copy-target" class="form-check-input mt-0" [checked]="selected === call" (change)="selected = call">
          <span class="badge call-code">{{call.codice}}</span>
          <span class="call-sede">{{call.sede}}</span>
          <span class="call-deadline text-nowrap">
            <svg class="icon icon-xs" aria-hidden="true"><use href="/assets/bootstrap-italia/svg/sprites.svg#it-clock"></use></svg>
            {{call.data_fine_invio_domande | date:'dd/MM/yyyy HH:mm'}}
          </span>
        </label>
      </div>
    </div>
    <div class="modal-footer d-flex align-items-center">
      <span class="small text-secondary me-auto">
        {{'application.copy_dialog.attachments' | translate}}<ng-container *ngIf="selected"> ·
        {{'application.copy_dialog.destination' | translate}} <strong class="text-dark">{{selected.codice}}</strong></ng-container>
      </span>
      <button class="btn btn-outline-secondary" (click)="modalRef.hide()" translate>button.cancel</button>
      <button class="btn btn-primary" [disabled]="!selected || copying" (click)="onCopy()">
        {{'application.copy_dialog.confirm' | translate}}
      </button>
    </div>
  `,
  styles: [`
    .search-box { position: relative; }
    .search-box .search-icon { position: absolute; left: .5rem; top: 50%; transform: translateY(-50%); fill: #5d7083; }
    .search-box input { padding-left: 2.25rem; }
    .call-options { display: flex; flex-direction: column; gap: .5rem; max-height: 55vh; overflow-y: auto; padding: 2px; }
    .call-option { display: flex; align-items: center; gap: .75rem; margin: 0; padding: .6rem .85rem; cursor: pointer;
      border: 1px solid #d9dadb; border-radius: 6px; font-size: .9rem; font-weight: 400; color: #17324d; }
    .call-option:hover { border-color: #0066cc; }
    .call-option.selected { border: 2px solid #0066cc; background: #f0f6fc; padding: calc(.6rem - 1px) calc(.85rem - 1px); }
    .call-option input { flex-shrink: 0; }
    .call-code { background: #e6f0fa; color: #004d99; font-weight: 600; font-size: .8rem; padding: .3rem .55rem; flex-shrink: 0; }
    .call-sede { flex: 1; min-width: 0; line-height: 1.3; }
    .call-deadline { font-size: .8rem; color: #5d7083; display: flex; align-items: center; gap: .25rem; }
    .call-deadline .icon { fill: #5d7083; }
    @media (max-width: 575.98px) {
      .call-option { flex-wrap: wrap; }
      .call-deadline { width: 100%; padding-left: 2rem; }
    }
  `]
})
export class CopyApplicationComponent implements OnInit {

  public application: Application;
  public calls: Call[];
  public selected: Call;
  public filter = '';
  public copying = false;
  /** Ordinamento per scadenza: prima quelli che scadono prima. */
  public sortAsc = true;

  @Output() copied = new EventEmitter<{callId: string, applicationId: string}>();

  constructor(
    public modalRef: ModalRef,
    private applicationService: ApplicationService,
    private callService: CallService,
    private apiMessageService: ApiMessageService,
    private translateService: TranslateService
  ) {}

  ngOnInit(): void {
    const call = this.application.call;
    this.callService.getAll({
      page: 0,
      offset: 100,
      filterType: 'active',
      type: call.objectTypeId.substring(2)
    }).subscribe((calls) => {
      this.calls = calls.filter(c => c.getObjectId() !== call.getObjectId());
    }, () => {
      this.calls = [];
    });
  }

  public filtered(): Call[] {
    const term = (this.filter || '').toLowerCase();
    const time = (c: Call) => c.data_fine_invio_domande ? new Date(c.data_fine_invio_domande).getTime() : Number.MAX_SAFE_INTEGER;
    return (this.calls || [])
      .filter(c =>
        !term ||
        (c.codice || '').toLowerCase().indexOf(term) !== -1 ||
        (c.sede || '').toLowerCase().indexOf(term) !== -1)
      .sort((a, b) => (time(a) - time(b)) * (this.sortAsc ? 1 : -1) || (a.codice || '').localeCompare(b.codice || ''));
  }

  public toggleSort(): void {
    this.sortAsc = !this.sortAsc;
  }

  public onCopy() {
    this.copying = true;
    this.applicationService.pasteApplication(this.application.getObjectId(), this.selected.getObjectId())
      .subscribe((applicationId) => {
        this.apiMessageService.sendMessage(MessageType.SUCCESS, 'application.copy_dialog.success');
        this.modalRef.hide();
        this.copied.emit({callId: this.selected.getObjectId(), applicationId: applicationId});
      }, () => {
        this.copying = false;
      });
  }
}
