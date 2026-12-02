import { Component, OnInit, inject } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';
import { ModalRef } from '../../shared/modal/modal.service';
import { AuthorityPickerComponent } from '../../shared/ui/authority-picker.component';
import { AdminService, Authority, AuthorityRole } from '../admin.service';

/**
 * Autorizzazioni sul nodo di un gruppo o di un utente (azione "autorizzazioni" del legacy, Ace.panel):
 * chi può gestirlo (FullControl), leggerlo (Read) o modificarlo (Write), ed ereditarietà dei permessi.
 */
@Component({
  selector: 'app-group-permissions-modal',
  standalone: true,
  imports: [ReactiveFormsModule, TranslatePipe, AuthorityPickerComponent],
  template: `
    <div class="modal-header">
      <h2 class="modal-title h5 no_toc">{{ 'admin.groups.actions.permissions' | translate }}: {{ authority.attr.displayName }}</h2>
      <button type="button" class="btn-close" [attr.aria-label]="'layout.close' | translate" (click)="modalRef.hide()">
        <svg class="icon"><use href="/bootstrap-italia/dist/svg/sprites.svg#it-close"></use></svg>
      </button>
    </div>
    <div class="modal-body pt-3">
      @if (!acl) {
        <p class="text-secondary">{{ 'layout.loading' | translate }}</p>
      } @else {
        <div class="form-check mb-3">
          <input id="group-acl-inherited" type="checkbox" [checked]="acl.isInherited" [disabled]="busy"
                 (change)="toggleInherited($any($event.target).checked)">
          <label for="group-acl-inherited">{{ 'document.permissions.inherited' | translate }}</label>
        </div>
        <form [formGroup]="form" (ngSubmit)="add()" class="card card-bg mb-3">
          <div class="card-body row align-items-end">
            <div class="form-group col-md-6">
              <app-authority-picker mode="both" formControlName="authority"></app-authority-picker>
            </div>
            <div class="form-group col-md-4">
              <label for="group-acl-role" class="active">{{ 'call_manage.permissions.role' | translate }}</label>
              <select id="group-acl-role" class="form-select" formControlName="role">
                @for (role of roles; track role) { <option [value]="role">{{ role }}</option> }
              </select>
            </div>
            <div class="form-group col-md-2 text-end">
              <button type="submit" class="btn btn-primary btn-sm" [disabled]="form.invalid || busy">{{ 'add' | translate }}</button>
            </div>
          </div>
        </form>
        <h3 class="h6">{{ 'call_manage.permissions.direct' | translate }}</h3>
        <table class="table table-sm">
          <tbody>
            @for (perm of acl.direct || []; track perm.authority.name + perm.role) {
              <tr>
                <td>{{ perm.authority.displayName }} <small class="text-muted">{{ perm.authority.name }}</small></td>
                <td>{{ perm.role }}</td>
                <td class="text-end">
                  <button type="button" class="btn btn-link btn-sm text-danger" [disabled]="busy" (click)="remove(perm)">{{ 'delete' | translate }}</button>
                </td>
              </tr>
            } @empty {
              <tr><td class="text-muted">{{ 'no_item' | translate }}</td></tr>
            }
          </tbody>
        </table>
        @if (acl.isInherited && acl.inherited?.length) {
          <h3 class="h6">{{ 'call_manage.permissions.inherited_list' | translate }}</h3>
          <table class="table table-sm text-muted">
            <tbody>
              @for (perm of acl.inherited; track perm.authority.name + perm.role) {
                <tr><td>{{ perm.authority.displayName }} <small>{{ perm.authority.name }}</small></td><td>{{ perm.role }}</td></tr>
              }
            </tbody>
          </table>
        }
      }
    </div>
    <div class="modal-footer">
      <button type="button" class="btn btn-outline-primary" (click)="modalRef.hide()">{{ 'layout.close' | translate }}</button>
    </div>
  `
})
export class GroupPermissionsModalComponent implements OnInit {
  public authority: Authority;
  public acl: any;
  public busy = false;
  /** Ruoli del legacy per gruppi e utenti. */
  public roles: AuthorityRole[] = ['FullControl', 'Read', 'Write'];
  public form: FormGroup;

  public readonly modalRef = inject(ModalRef);
  private readonly adminService = inject(AdminService);
  private readonly formBuilder = inject(FormBuilder);

  ngOnInit(): void {
    this.form = this.formBuilder.group({ authority: ['', Validators.required], role: ['Read' as AuthorityRole, Validators.required] });
    this.load();
  }

  load(): void {
    this.adminService.groupAcl(this.authority.attr.id).subscribe(acl => this.acl = acl, () => this.acl = { direct: [] });
  }

  add(): void {
    this.busy = true;
    this.adminService.addGroupAcl(this.authority.attr.id, String(this.form.value.authority || '').trim(), this.form.value.role)
      .subscribe(() => {
        this.busy = false;
        this.form.patchValue({ authority: '' });
        this.load();
      }, () => this.busy = false);
  }

  remove(perm: any): void {
    this.busy = true;
    this.adminService.removeGroupAcl(this.authority.attr.id, perm.authority.name, perm.role).subscribe(() => {
      this.busy = false;
      this.load();
    }, () => this.busy = false);
  }

  toggleInherited(value: boolean): void {
    this.busy = true;
    this.adminService.setGroupAclInherited(this.authority.attr.id, value).subscribe(() => {
      this.busy = false;
      this.load();
    }, () => this.busy = false);
  }
}
