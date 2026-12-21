import { Component, HostListener, OnInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ModalService } from '../../shared/modal/modal.service';
import { forkJoin } from 'rxjs';
import { AdminService, Authority } from '../admin.service';
import { CacheService } from '../../core/cache.service';
import { ApiMessageService, MessageType } from '../../core/api-message.service';
import { ModalConfirmComponent } from '../../shared/tags/wizard/modal-confirm.component';
import { Sede } from '../../common/model/sede.model';
import { GroupDetailsModalComponent } from './group-details-modal.component';
import { GroupEditModalComponent } from './group-edit-modal.component';
import { GroupPermissionsModalComponent } from './group-permissions-modal.component';

interface PathItem {
  nodeRef: string;
  fullName: string;
  displayName: string;
}

/**
 * Gestione dei gruppi (route /admin/groups) e dei gruppi gestori (route /admin/gestori, zona AUTH.EXT.gestori).
 * Riproduce le pagine legacy groups e gestori: navigazione ad albero, creazione ed eliminazione
 * di gruppi, aggiunta e rimozione di membri, elenco degli utenti di un gruppo.
 */
@Component({
  standalone: false,
  selector: 'app-admin-groups',
  template: `
    <nav class="breadcrumb-container" aria-label="breadcrumb">
      <ol class="breadcrumb p-0 mb-2">
        <li class="breadcrumb-item">
          <a href="javascript:" (click)="goTo(-1)">{{(gestori ? 'admin.menu.gestori' : 'admin.groups.root') | translate}}</a>
          <span class="separator" *ngIf="path.length">/</span>
        </li>
        <li *ngFor="let item of path; let i = index; let last = last" class="breadcrumb-item" [ngClass]="{'active': last}">
          <a *ngIf="!last" href="javascript:" (click)="goTo(i)">{{item.displayName}}</a>
          <span *ngIf="last">{{item.displayName}}</span>
          <span class="separator" *ngIf="!last">/</span>
        </li>
      </ol>
    </nav>

    <!-- non "toolbar": in Bootstrap Italia è un componente con altezza fissa e un'ombra più larga della pagina -->
    <div class="groups-actions-bar d-flex flex-wrap align-items-center gap-2 mb-3">
      <button type="button" class="btn btn-primary btn-sm btn-icon" [class.active]="showCreate"
              (click)="showCreate = !showCreate; showAddMember = false">
        <svg class="icon icon-sm icon-white me-1"><use href="/bootstrap-italia/dist/svg/sprites.svg#it-plus-circle"></use></svg>
        <span>{{ 'admin.groups.create' | translate }}</span>
      </button>
      <ng-container *ngIf="current">
        <button type="button" class="btn btn-outline-primary btn-sm btn-icon" [class.active]="showAddMember"
                (click)="showAddMember = !showAddMember; showCreate = false">
          <svg class="icon icon-sm icon-primary me-1"><use href="/bootstrap-italia/dist/svg/sprites.svg#it-user"></use></svg>
          <span>{{ 'admin.groups.addMember' | translate }}</span>
        </button>
        <button type="button" class="btn btn-outline-primary btn-sm btn-icon" (click)="loadMembers()">
          <svg class="icon icon-sm icon-primary me-1"><use href="/bootstrap-italia/dist/svg/sprites.svg#it-list"></use></svg>
          <span>{{ 'admin.groups.allMembers' | translate }}</span>
        </button>
      </ng-container>
    </div>

    <div *ngIf="showCreate" class="card card-bg mb-3">
      <div class="card-body">
        <h5 class="card-title">{{ 'admin.groups.create' | translate }}</h5>
        <form [formGroup]="groupForm" (ngSubmit)="onSaveGroup()">
          <div class="row">
            <div class="form-group col-md-6">
              <label for="g-name" class="active" translate>admin.groups.name</label>
              <input id="g-name" type="text" class="form-control" formControlName="group_name">
            </div>
            <div class="form-group col-md-6">
              <label for="g-display" class="active" translate>admin.groups.displayName</label>
              <input id="g-display" type="text" class="form-control" formControlName="display_name">
            </div>
          </div>
          <div class="row" *ngIf="gestori && current">
            <div class="form-group col-md-6">
              <label for="g-calltype" class="active" translate>admin.gestori.callType</label>
              <select id="g-calltype" class="form-select" formControlName="call_type">
                <option value=""></option>
                <option *ngFor="let type of callTypes" [value]="type.key">{{type.key | translate}}</option>
              </select>
            </div>
            <div class="form-group col-md-6">
              <label for="g-sede" class="active" translate>admin.gestori.sede</label>
              <select id="g-sede" class="form-select" formControlName="sede" multiple size="6">
                <option *ngFor="let sede of sedi" [value]="sede.sedeId">{{sede.label}}</option>
              </select>
            </div>
          </div>
          <div class="text-end">
            <button type="button" class="btn btn-outline-secondary btn-sm me-2" (click)="showCreate = false" translate>button.cancel</button>
            <button type="submit" class="btn btn-primary btn-sm" [disabled]="groupForm.invalid" translate>save</button>
          </div>
        </form>
      </div>
    </div>

    <div *ngIf="showAddMember && current" class="card card-bg mb-3">
      <div class="card-body">
        <h5 class="card-title" translate>admin.groups.addMember</h5>
        <p class="small text-muted" translate>admin.groups.addMemberHint</p>
        <div class="row align-items-end">
          <div class="form-group col-md-8">
            <!-- utente o gruppo, con l'autocompletamento comune (come nel legacy cnr.ui.authority) -->
            <app-authority-picker mode="both" [(ngModel)]="memberName"></app-authority-picker>
          </div>
          <div class="form-group col-md-4 text-end">
            <button class="btn btn-primary btn-sm" [disabled]="!memberName" (click)="onAddMember()" translate>add</button>
          </div>
        </div>
      </div>
    </div>

    <div *ngIf="members" class="alert alert-info">
      <button type="button" class="btn-close float-end" aria-label="Close" (click)="members = null"></button>
      <strong>{{'admin.groups.allMembersOf' | translate:{value: current?.displayName} }}</strong> ({{members.length}})
      <div class="small mt-2">{{members.join(', ')}}</div>
    </div>

    <app-layout-wait [loaded]="children"></app-layout-wait>
    <div *ngIf="children && children.length === 0" class="alert alert-light" translate>no_item</div>
    <table *ngIf="children && children.length" class="table table-hover align-middle groups">
      <tbody>
        <tr *ngFor="let child of children">
          <td>
            <div class="d-flex align-items-center gap-3">
              <span class="avatar size-sm flex-shrink-0" [ngClass]="child.attr.type === 'GROUP' ? 'avatar-primary' : 'avatar-secondary'" aria-hidden="true">
                <!-- gruppo: più persone (negli sprite di Bootstrap Italia non c'è un'icona di gruppo di persone) -->
                <svg *ngIf="child.attr.type === 'GROUP'" class="icon authority-icon" viewBox="0 0 24 24" focusable="false">
                  <path d="M9 11.5a3.25 3.25 0 1 0 0-6.5 3.25 3.25 0 0 0 0 6.5zm0-5.5a2.25 2.25 0 1 1 0 4.5 2.25 2.25 0 0 1 0-4.5zM9 12.75c-3.3 0-6 1.85-6 4.25V19h12v-2c0-2.4-2.7-4.25-6-4.25zM4 18v-1c0-1.7 2.2-3.25 5-3.25s5 1.55 5 3.25v1H4zM16.5 11.5a2.75 2.75 0 1 0 0-5.5.5.5 0 0 0 0 1 1.75 1.75 0 1 1 0 3.5.5.5 0 0 0 0 1zM17.25 12.8a.5.5 0 0 0-.1 1c1.75.2 2.85 1.25 2.85 2.45V18h-3.25a.5.5 0 0 0 0 1H21v-2.75c0-1.8-1.6-3.2-3.75-3.45z"/>
                </svg>
                <svg *ngIf="child.attr.type !== 'GROUP'" class="icon authority-icon"><use href="/bootstrap-italia/dist/svg/sprites.svg#it-user"></use></svg>
              </span>
              <span class="d-flex flex-column min-w-0">
                <a *ngIf="child.attr.type === 'GROUP'" href="javascript:" class="fw-semibold" (click)="open(child)">{{child.attr.displayName}}</a>
                <span *ngIf="child.attr.type !== 'GROUP'" class="fw-semibold">{{child.attr.displayName}}</span>
                <small class="text-secondary text-truncate">{{child.attr.shortName}}</small>
              </span>
            </div>
          </td>
          <td class="text-end text-nowrap actions-cell">
            <!-- azioni come nel legacy: "visualizza" e il menu con le altre azioni -->
            <div class="btn-group actions" role="group">
              <button type="button" class="btn btn-outline-primary btn-xs btn-icon" (click)="onShow(child)">
                <svg class="icon icon-xs icon-primary me-1"><use href="/bootstrap-italia/dist/svg/sprites.svg#it-password-visible"></use></svg>
                <span>{{ 'admin.groups.actions.show' | translate }}</span>
              </button>
              <button type="button" class="btn btn-outline-primary btn-xs toggle" [class.open]="menuFor === child.attr.id"
                      [attr.aria-expanded]="menuFor === child.attr.id" aria-haspopup="menu"
                      [attr.aria-label]="'admin.groups.actions.more' | translate" (click)="toggleMenu(child, $event)">
                <svg class="icon icon-xs icon-primary"><use href="/bootstrap-italia/dist/svg/sprites.svg#it-expand"></use></svg>
              </button>
              <div *ngIf="menuFor === child.attr.id" class="dropdown-menu show actions-menu" role="menu" (click)="$event.stopPropagation()">
                <div class="link-list-wrapper">
                  <ul class="link-list">
                    <li>
                      <a class="list-item" role="menuitem" href="javascript:" (click)="run(onShow, child)">
                        <svg class="icon icon-sm icon-primary"><use href="/bootstrap-italia/dist/svg/sprites.svg#it-password-visible"></use></svg>
                        <span>{{ 'admin.groups.actions.show' | translate }}</span>
                      </a>
                    </li>
                    <li *ngIf="can(child, 'CAN_APPLY_ACL')">
                      <a class="list-item" role="menuitem" href="javascript:" (click)="run(onPermissions, child)">
                        <svg class="icon icon-sm icon-primary"><use href="/bootstrap-italia/dist/svg/sprites.svg#it-key"></use></svg>
                        <span>{{ 'admin.groups.actions.permissions' | translate }}</span>
                      </a>
                    </li>
                    <li *ngIf="child.attr.type === 'GROUP' && can(child, 'CAN_UPDATE_PROPERTIES')">
                      <a class="list-item" role="menuitem" href="javascript:" (click)="run(onEdit, child)">
                        <svg class="icon icon-sm icon-primary"><use href="/bootstrap-italia/dist/svg/sprites.svg#it-pencil"></use></svg>
                        <span>{{ 'admin.groups.actions.edit' | translate }}</span>
                      </a>
                    </li>
                    <ng-container *ngIf="current || (child.attr.type === 'GROUP' && can(child, 'CAN_DELETE_OBJECT'))">
                      <li><span class="divider" role="separator"></span></li>
                      <li *ngIf="current">
                        <a class="list-item danger" role="menuitem" href="javascript:" (click)="run(onRemoveMember, child)">
                          <svg class="icon icon-sm icon-danger"><use href="/bootstrap-italia/dist/svg/sprites.svg#it-maximize"></use></svg>
                          <span>{{ 'admin.groups.actions.removeAssociation' | translate }}</span>
                        </a>
                      </li>
                      <li *ngIf="child.attr.type === 'GROUP' && can(child, 'CAN_DELETE_OBJECT')">
                        <a class="list-item danger" role="menuitem" href="javascript:" (click)="run(onDeleteGroup, child)">
                          <svg class="icon icon-sm icon-danger"><use href="/bootstrap-italia/dist/svg/sprites.svg#it-delete"></use></svg>
                          <span>{{ 'admin.groups.actions.delete' | translate }}</span>
                        </a>
                      </li>
                    </ng-container>
                  </ul>
                </div>
              </div>
            </div>
          </td>
        </tr>
      </tbody>
    </table>
  `,
  styles: [`
    .groups-actions-bar .btn.active { box-shadow: inset 0 0 0 2px rgba(0, 0, 0, .15); }
    .groups td { padding-top: .6rem; padding-bottom: .6rem; }
    .groups .avatar.size-sm { width: 2.25rem; height: 2.25rem; }
    .groups .authority-icon { width: 1.35rem; height: 1.35rem; fill: #fff; }
    .groups .min-w-0 { min-width: 0; }
    .actions-cell { width: 1%; }
    .actions { position: relative; }
    .actions .btn-xs { padding: .25rem .7rem; font-size: .8125rem; line-height: 1.4; box-shadow: none; }
    .actions .toggle { padding-left: .45rem; padding-right: .45rem; }
    .actions .toggle .icon { transition: transform .15s ease-in-out; }
    .actions .toggle.open .icon { transform: rotate(180deg); }
    .actions-menu { position: absolute; top: calc(100% + .25rem); right: 0; left: auto; z-index: 1000; min-width: 15rem;
      padding: .35rem 0; border: 0; border-radius: 4px; box-shadow: 0 .5rem 1.5rem rgba(0, 0, 0, .15); }
    .actions-menu .link-list-wrapper ul { margin: 0; }
    .actions-menu .list-item { display: flex; align-items: center; gap: .75rem; padding: .45rem 1.1rem; font-size: .9375rem;
      color: #17324d; text-decoration: none; }
    .actions-menu .list-item:hover, .actions-menu .list-item:focus { background: #f0f6fc; }
    .actions-menu .list-item.danger { color: #cc334d; }
    .actions-menu .list-item.danger:hover, .actions-menu .list-item.danger:focus { background: #fdf2f4; }
    .actions-menu .divider { display: block; height: 1px; margin: .35rem 0; background: #e3e8ee; }
  `]
})
export class GroupsComponent implements OnInit {

  public static ZONE_GESTORI = 'AUTH.EXT.gestori';
  public static GESTORI_CALL_TYPE = 'jconon_group_gestori:call_type';
  public static GESTORI_SEDE = 'jconon_group_gestori:sede';

  public gestori = false;
  public path: PathItem[] = [];
  public children: Authority[];
  public members: string[];
  public showCreate = false;
  public showAddMember = false;
  /** Riga con il menu delle azioni aperto (nodeRef del gruppo o utente). */
  public menuFor: string = null;
  public memberName: string;
  public groupOptions: any[] = [];
  public groupForm: FormGroup;
  public callTypes: any[] = [];
  public sedi: Sede[] = [];

  constructor(
    private route: ActivatedRoute,
    private formBuilder: FormBuilder,
    private adminService: AdminService,
    private cacheService: CacheService,
    private modalService: ModalService,
    private apiMessageService: ApiMessageService
  ) {}

  get current(): PathItem {
    return this.path.length ? this.path[this.path.length - 1] : null;
  }

  ngOnInit(): void {
    this.gestori = !!this.route.snapshot.data['gestori'];
    this.groupForm = this.formBuilder.group({
      group_name: ['', [Validators.required, Validators.pattern(/^[A-Za-z0-9_\-.]+$/)]],
      display_name: ['', Validators.required],
      call_type: [''],
      sede: [[]]
    });
    if (this.gestori) {
      forkJoin([this.cacheService.cache(), this.cacheService.sedi('true')]).subscribe(([cache, sedi]) => {
        this.callTypes = cache.jsonlistCallType || [];
        this.sedi = sedi;
      });
    }
    this.load();
  }

  load() {
    this.children = undefined;
    this.members = null;
    // la zona dei gestori filtra solo la radice: dentro un gruppo i membri (utenti) non sono nella zona
    // AUTH.EXT.gestori e il filtro li nasconderebbe, lasciando visibili solo i sottogruppi
    this.adminService.groupChildren(
      this.current ? this.current.fullName : undefined,
      this.gestori && !this.current ? GroupsComponent.ZONE_GESTORI : undefined
    ).subscribe(children => {
      this.children = (children || []).sort((a, b) =>
        (a.attr.type === b.attr.type ? 0 : a.attr.type === 'GROUP' ? -1 : 1) ||
        (a.attr.displayName || '').localeCompare(b.attr.displayName || ''));
    }, () => this.children = []);
  }

  open(child: Authority) {
    this.path.push({ nodeRef: child.attr.id, fullName: child.attr.fullName, displayName: child.attr.displayName });
    this.resetPanels();
    this.load();
  }

  goTo(index: number) {
    this.path = this.path.slice(0, index + 1);
    this.resetPanels();
    this.load();
  }

  loadMembers() {
    this.adminService.groupMembers(this.current.fullName).subscribe(members => this.members = members || []);
  }

  /** Crea un gruppo (la modifica avviene nella finestra di modifica). */
  onSaveGroup() {
    const value = this.groupForm.value;
    const group: any = { group_name: value.group_name, display_name: value.display_name };
    if (this.current) {
      group.parent_group_name = this.current.fullName;
    }
    let request;
    if (this.gestori) {
      if (this.current) {
        group.extraProperty = {
          [GroupsComponent.GESTORI_CALL_TYPE]: value.call_type || null,
          [GroupsComponent.GESTORI_SEDE]: value.sede && value.sede.length ? value.sede : null
        };
      }
      request = this.adminService.saveGestori(group);
    } else {
      request = this.adminService.saveGroup(group);
    }
    request.subscribe(() => {
      this.apiMessageService.sendMessage(MessageType.SUCCESS, 'admin.groups.saved');
      this.resetPanels();
      this.load();
    });
  }

  /** Azione consentita sul nodo (allowableActions del webscript dei gruppi); senza elenco tutte, come prima. */
  can(child: Authority, action: string): boolean {
    const actions = child.attr.allowableActions;
    return !actions || !actions.length || actions.includes(action);
  }

  toggleMenu(child: Authority, event: Event) {
    event.stopPropagation();
    this.menuFor = this.menuFor === child.attr.id ? null : child.attr.id;
  }

  /** Esegue l'azione del menu e lo chiude. */
  run(action: (child: Authority) => void, child: Authority) {
    this.menuFor = null;
    action.call(this, child);
  }

  @HostListener('document:click')
  @HostListener('document:keydown.escape')
  closeMenu() {
    this.menuFor = null;
  }

  onShow(child: Authority) {
    this.modalService.show(GroupDetailsModalComponent, { initialState: { authority: child }, class: 'modal-dialog-centered' });
  }

  onPermissions(child: Authority) {
    this.modalService.show(GroupPermissionsModalComponent, { initialState: { authority: child }, class: 'modal-lg' });
  }

  /** Modifica in una finestra: nome visualizzato e, per i gestori dentro una tipologia, tipologia di bando e sedi. */
  onEdit(child: Authority) {
    const show = (initialState: any) => {
      const ref = this.modalService.show(GroupEditModalComponent, {
        initialState: Object.assign({ authority: child }, initialState), class: 'modal-dialog-centered'
      });
      ref.content.saved.subscribe(() => {
        this.apiMessageService.sendMessage(MessageType.SUCCESS, 'admin.groups.saved');
        this.load();
      });
    };
    if (!(this.gestori && this.current)) {
      show({});
      return;
    }
    this.adminService.groupMetadata(child.attr.id).subscribe(metadata => {
      const properties = metadata && metadata.properties ? metadata.properties : {};
      const sede = properties[GroupsComponent.GESTORI_SEDE];
      show({
        gestori: true, callTypes: this.callTypes, sedi: this.sedi,
        callType: properties[GroupsComponent.GESTORI_CALL_TYPE] || '',
        sede: Array.isArray(sede) ? sede : (sede ? [sede] : [])
      });
    });
  }

  onSearchGroup() {
    const term = (this.memberName || '').trim().replace(/\*/g, '');
    if (term.length < 3) {
      this.groupOptions = [];
      return;
    }
    this.adminService.searchGroups('*' + term + '*')
      .subscribe(result => this.groupOptions = result.groups || [], () => this.groupOptions = []);
  }

  onAddMember() {
    this.adminService.addGroupChild(this.current.fullName, this.memberName.trim()).subscribe(() => {
      this.apiMessageService.sendMessage(MessageType.SUCCESS, 'admin.groups.memberAdded');
      this.memberName = '';
      this.showAddMember = false;
      this.load();
    });
  }

  onRemoveMember(child: Authority) {
    this.confirm('admin.groups.confirmRemoveMember', () =>
      this.adminService.removeGroupChild(this.current.nodeRef, child.attr.authorityId).subscribe(() => this.load()));
  }

  onDeleteGroup(child: Authority) {
    this.confirm('admin.groups.confirmDelete', () =>
      this.adminService.deleteGroup(child.attr.fullName).subscribe(() => {
        this.apiMessageService.sendMessage(MessageType.SUCCESS, 'admin.groups.deleted');
        this.load();
      }));
  }

  private resetPanels() {
    this.showCreate = false;
    this.showAddMember = false;
    this.groupForm.reset({ group_name: '', display_name: '', call_type: '', sede: [] });
  }

  private confirm(body: string, action: () => void) {
    const modalRef = this.modalService.show(ModalConfirmComponent,
      Object.assign({ initialState: { body } }, { animated: true, class: 'modal-dialog-centered' }));
    modalRef.content.confirm.subscribe(() => action());
  }
}
