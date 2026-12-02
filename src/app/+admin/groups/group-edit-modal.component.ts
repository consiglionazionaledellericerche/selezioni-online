import { Component, EventEmitter, OnInit, Output, inject } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';
import { Observable, of } from 'rxjs';
import { switchMap } from 'rxjs/operators';
import { ModalRef } from '../../shared/modal/modal.service';
import { Sede } from '../../common/model/sede.model';
import { AdminService, Authority } from '../admin.service';

/**
 * Modifica di un gruppo (azione "modifica" del legacy) in una finestra: il nome visualizzato e, per i gruppi gestori
 * dentro una tipologia, la tipologia di bando e le sedi. Al salvataggio emette "saved".
 */
@Component({
  selector: 'app-group-edit-modal',
  standalone: true,
  imports: [ReactiveFormsModule, TranslatePipe],
  template: `
    <div class="modal-header">
      <h2 class="modal-title h5 no_toc d-flex align-items-center">
        <svg class="icon icon-primary me-2"><use href="/bootstrap-italia/dist/svg/sprites.svg#it-pencil"></use></svg>
        {{ 'admin.groups.edit' | translate }}
      </h2>
      <button type="button" class="btn-close" [attr.aria-label]="'layout.close' | translate" (click)="modalRef.hide()">
        <svg class="icon"><use href="/bootstrap-italia/dist/svg/sprites.svg#it-close"></use></svg>
      </button>
    </div>
    <form [formGroup]="form" (ngSubmit)="save()">
      <div class="modal-body pt-4">
        <div class="form-group">
          <label for="ge-name" class="active">{{ 'admin.groups.name' | translate }}</label>
          <input id="ge-name" type="text" class="form-control" [value]="authority.attr.fullName" readonly>
        </div>
        <div class="form-group">
          <label for="ge-display" class="active">{{ 'admin.groups.displayName' | translate }}</label>
          <input id="ge-display" type="text" class="form-control" formControlName="display_name" autocomplete="off">
        </div>
        @if (gestori) {
          <div class="select-wrapper form-group">
            <label for="ge-calltype">{{ 'admin.gestori.callType' | translate }}</label>
            <select id="ge-calltype" formControlName="call_type">
              <option value=""></option>
              @for (type of callTypes; track type.key) { <option [value]="type.key">{{ type.key | translate }}</option> }
            </select>
          </div>
          <div class="form-group mb-0">
            <label for="ge-sede" class="active">{{ 'admin.gestori.sede' | translate }}</label>
            <select id="ge-sede" class="form-select" formControlName="sede" multiple size="6">
              @for (sede of sedi; track sede.sedeId) { <option [value]="sede.sedeId">{{ sede.label }}</option> }
            </select>
          </div>
        }
      </div>
      <div class="modal-footer">
        <button type="button" class="btn btn-outline-secondary btn-sm" (click)="modalRef.hide()">{{ 'button.cancel' | translate }}</button>
        <button type="submit" class="btn btn-primary btn-sm" [disabled]="form.invalid || busy">{{ 'save' | translate }}</button>
      </div>
    </form>
  `
})
export class GroupEditModalComponent implements OnInit {
  public static GESTORI_CALL_TYPE = 'jconon_group_gestori:call_type';
  public static GESTORI_SEDE = 'jconon_group_gestori:sede';

  public authority: Authority;
  /** Gruppo gestori dentro una tipologia: si modificano anche tipologia di bando e sedi. */
  public gestori = false;
  public callTypes: any[] = [];
  public sedi: Sede[] = [];
  /** Valori attuali delle proprietà dei gestori. */
  public callType = '';
  public sede: string[] = [];
  public busy = false;
  public form: FormGroup;

  @Output() saved = new EventEmitter<void>();

  public readonly modalRef = inject(ModalRef);
  private readonly adminService = inject(AdminService);
  private readonly formBuilder = inject(FormBuilder);

  ngOnInit(): void {
    this.form = this.formBuilder.group({
      display_name: [this.authority.attr.displayName, Validators.required],
      call_type: [this.callType || ''],
      sede: [this.sede || []]
    });
  }

  save(): void {
    const value = this.form.value;
    const displayName = String(value.display_name || '').trim();
    this.busy = true;
    // gestori: il servizio dei gruppi aggiorna solo le proprietà aggiuntive, il nome visualizzato si salva a parte
    const properties: Observable<any> = this.gestori ? this.adminService.saveGestori({
      group_name: this.authority.attr.fullName,
      extraProperty: {
        [GroupEditModalComponent.GESTORI_CALL_TYPE]: value.call_type || null,
        [GroupEditModalComponent.GESTORI_SEDE]: value.sede && value.sede.length ? value.sede : null
      }
    }) : of(null);
    properties.pipe(
      switchMap(() => displayName && displayName !== this.authority.attr.displayName ?
        this.adminService.updateGroupDisplayName(this.authority.attr.id, displayName) : of(null))
    ).subscribe(() => {
      this.busy = false;
      this.saved.emit();
      this.modalRef.hide();
    }, () => this.busy = false);
  }
}
