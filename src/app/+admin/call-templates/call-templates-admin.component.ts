import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { TranslateService } from '@ngx-translate/core';
import { CallTemplate, CallTemplateRequest, CallTemplateService } from '../../core/call/call-template.service';
import { CacheService } from '../../core/cache.service';
import { CallService } from '../../core/call/call.service';
import { ApiMessageService, MessageType } from '../../core/api-message.service';
import { ModalService } from '../../shared/modal/modal.service';
import { ModalConfirmComponent } from '../../shared/tags/wizard/modal-confirm.component';

interface TemplateForm extends CallTemplateRequest {
  /** Gruppo scelto nel selettore, da aggiungere all'elenco. */
  group?: string;
}

/**
 * Modelli di bando (amministratori e gruppo CONCORSI): bandi spostati nella cartella call-templates, con nome,
 * descrizione e gruppi che li vedono quando creano un bando della stessa tipologia.
 */
@Component({
  selector: 'app-call-templates-admin',
  standalone: false,
  template: `
    <p class="text-secondary" translate>admin.call_templates.intro</p>

    <div class="d-flex flex-wrap justify-content-end gap-2 mb-3">
      <button type="button" class="btn btn-outline-primary btn-sm btn-icon" [class.active]="mode === 'new'" (click)="toggle('new')">
        <svg class="icon icon-sm icon-primary me-1"><use href="/bootstrap-italia/dist/svg/sprites.svg#it-file"></use></svg>
        {{ 'admin.call_templates.create' | translate }}
      </button>
      <button type="button" class="btn btn-primary btn-sm btn-icon" [class.active]="mode === 'move'" (click)="toggle('move')">
        <svg class="icon icon-sm icon-white me-1"><use href="/bootstrap-italia/dist/svg/sprites.svg#it-plus-circle"></use></svg>
        {{ 'admin.call_templates.add' | translate }}
      </button>
    </div>

    <div *ngIf="mode === 'new'" class="card card-bg mb-4">
      <div class="card-body">
        <h2 class="h5 text-primary" translate>admin.call_templates.create</h2>
        <p class="small text-secondary" translate>admin.call_templates.create_help</p>
        <div class="form-group">
          <label for="create-call-type" class="active" translate>admin.call_templates.call_type</label>
          <select id="create-call-type" class="form-select" [(ngModel)]="newCallType">
            <option value=""></option>
            <option *ngFor="let type of callTypes" [value]="type.key">{{ type.key | translate }}</option>
          </select>
        </div>
        <ng-container *ngTemplateOutlet="formFields; context: {form: newForm, prefix: 'create'}"></ng-container>
        <div class="text-end">
          <button type="button" class="btn btn-outline-secondary btn-sm me-2" (click)="toggle('new')" translate>cancel</button>
          <button type="button" class="btn btn-primary btn-sm" [disabled]="busy || !newCallType || !newForm.title" (click)="create()" translate>admin.call_templates.create_submit</button>
        </div>
      </div>
    </div>

    <div *ngIf="mode === 'move'" class="card card-bg mb-4">
      <div class="card-body">
        <h2 class="h5 text-primary" translate>admin.call_templates.add</h2>
        <p class="small text-secondary" translate>admin.call_templates.add_help</p>
        <div class="row">
          <div class="form-group col-md-6">
            <label for="template-call-type" class="active" translate>admin.call_templates.call_type</label>
            <select id="template-call-type" class="form-select" [(ngModel)]="newCallType" (ngModelChange)="onChangeCallType()">
              <option value=""></option>
              <option *ngFor="let type of callTypes" [value]="type.key">{{ type.key | translate }}</option>
            </select>
          </div>
          <div class="form-group col-md-6">
            <app-autocomplete label="admin.call_templates.call" [path]="callService.getSelect2Mapping()" resultName="items"
              resultId="jconon_call:codice" [display]="callDisplay" [params]="callParams" [placeholder]="'layout.search_call'"
              [(ngModel)]="newForm.codice"></app-autocomplete>
          </div>
        </div>
        <ng-container *ngTemplateOutlet="formFields; context: {form: newForm, prefix: 'new'}"></ng-container>
        <div class="text-end">
          <button type="button" class="btn btn-outline-secondary btn-sm me-2" (click)="toggle('move')" translate>cancel</button>
          <button type="button" class="btn btn-primary btn-sm" [disabled]="busy || !newForm.codice?.trim() || !newForm.title" (click)="add()" translate>admin.call_templates.move</button>
        </div>
      </div>
    </div>

    <app-layout-wait [loaded]="templates"></app-layout-wait>
    <div *ngIf="templates && templates.length === 0" class="alert alert-info" translate>admin.call_templates.empty</div>

    <ng-container *ngFor="let group of grouped">
      <h2 class="h5 text-primary mt-4">{{ group.label | translate }}</h2>
      <ul class="list-group mb-3">
        <li *ngFor="let template of group.items" class="list-group-item">
          <div class="d-flex flex-wrap align-items-start gap-2">
            <div class="flex-grow-1 min-w-0">
              <div class="fw-semibold">{{ template.title }}</div>
              <div *ngIf="template.description" class="small">{{ template.description }}</div>
              <small *ngIf="template.lastModificationDate" class="text-secondary">
                {{ 'call_manage.template.updated' | translate }} {{ template.lastModificationDate | date:'dd/MM/yyyy' }}
              </small>
            </div>
            <div class="d-flex flex-wrap gap-2">
              <a class="btn btn-outline-primary btn-sm" [routerLink]="['/manage-call']"
                 [queryParams]="{'call-type': template.type, 'cmis:objectId': template.id}" translate>admin.call_templates.edit_call</a>
              <button type="button" class="btn btn-outline-primary btn-sm" (click)="edit(template)" translate>admin.call_templates.edit</button>
              <button type="button" class="btn btn-outline-danger btn-sm" [disabled]="busy" (click)="remove(template)" translate>delete</button>
            </div>
          </div>
          <div *ngIf="editing === template.id && editForm" class="border-top mt-3 pt-3">
            <ng-container *ngTemplateOutlet="formFields; context: {form: editForm, prefix: 'edit'}"></ng-container>
            <div class="text-end">
              <button type="button" class="btn btn-outline-secondary btn-sm me-2" (click)="editing = undefined" translate>cancel</button>
              <button type="button" class="btn btn-primary btn-sm" [disabled]="busy || !editForm.title" (click)="save(template)" translate>save</button>
            </div>
          </div>
        </li>
      </ul>
    </ng-container>

    <ng-template #formFields let-form="form" let-prefix="prefix">
      <div class="form-group">
        <label [attr.for]="prefix + '-title'" class="active" translate>admin.call_templates.title</label>
        <input [id]="prefix + '-title'" type="text" class="form-control" maxlength="120" [(ngModel)]="form.title">
      </div>
      <div class="form-group">
        <label [attr.for]="prefix + '-description'" class="active" translate>admin.call_templates.description</label>
        <textarea [id]="prefix + '-description'" class="form-control" rows="2" maxlength="500" [(ngModel)]="form.description"></textarea>
      </div>
      <h3 class="h6" translate>admin.call_templates.groups</h3>
      <p class="small text-secondary" translate>admin.call_templates.groups_help</p>
      <ul class="list-group mb-2" *ngIf="form.groups.length">
        <li *ngFor="let g of form.groups" class="list-group-item d-flex justify-content-between align-items-center py-2">
          <span><app-authority-icon [group]="true" iconClass="icon-sm icon-primary me-1"></app-authority-icon>{{ g }}</span>
          <button type="button" class="btn btn-link btn-sm text-danger" (click)="removeGroup(form, g)" translate>delete</button>
        </li>
      </ul>
      <div class="row align-items-end">
        <div class="form-group col-md-8">
          <app-authority-picker mode="groups" [(ngModel)]="form.group"></app-authority-picker>
        </div>
        <div class="form-group col-md-4 text-end">
          <button type="button" class="btn btn-outline-primary btn-sm" [disabled]="!form.group" (click)="addGroup(form)" translate>add</button>
        </div>
      </div>
    </ng-template>
  `
})
export class CallTemplatesAdminComponent implements OnInit {

  public templates: CallTemplate[];
  public grouped: { label: string; items: CallTemplate[] }[] = [];
  /** Form aperto: creazione da zero ('new') o spostamento di un bando esistente ('move'). */
  public mode: 'new' | 'move' = undefined;
  public newForm: TemplateForm = this.emptyForm();
  public editing: string;
  public editForm: TemplateForm;
  public busy = false;
  /** Tipologia e bandi del selettore "Aggiungi un bando ai modelli", come nell'HelpDesk. */
  public callTypes: any[] = [];
  public newCallType = '';
  public callParams: { [key: string]: string } = {};
  public callDisplay = (call: any) => ({
    title: call['jconon_call:codice'],
    subtitle: [call['jconon_call:profilo'], call['jconon_call:sede']].filter(v => !!v).join(' — ')
  });
  private typeLabels: { [key: string]: string } = {};

  constructor(private callTemplateService: CallTemplateService,
              private cacheService: CacheService,
              public callService: CallService,
              private apiMessageService: ApiMessageService,
              private modalService: ModalService,
              private router: Router,
              private translateService: TranslateService) {}

  ngOnInit(): void {
    this.cacheService.cache().subscribe(cache => {
      const types = (cache && cache.jsonlistCallType || []);
      types.forEach((type: any) => this.typeLabels[type.key] = type.label || type.key);
      this.callTypes = types.filter((type: any) => !type.childs);
      this.group();
    });
    this.load();
  }

  load(): void {
    this.callTemplateService.list().subscribe(templates => {
      this.templates = templates || [];
      this.group();
    }, () => this.templates = []);
  }

  toggle(mode: 'new' | 'move'): void {
    this.mode = this.mode === mode ? undefined : mode;
    this.newForm = this.emptyForm();
    this.newCallType = '';
    this.callParams = {};
  }

  onChangeCallType(): void {
    const type = this.newCallType;
    this.newForm.codice = '';
    this.callParams = type ? { type: type.substring(2) } : {};
  }

  add(): void {
    this.busy = true;
    this.callTemplateService.fromCall(this.request(this.newForm)).subscribe(() => {
      this.busy = false;
      this.mode = undefined;
      this.apiMessageService.sendMessage(MessageType.SUCCESS, this.translateService.instant('admin.call_templates.moved'));
      this.load();
    }, () => this.busy = false);
  }

  /** Crea il modello vuoto e apre subito la gestione del bando per completarne impostazioni ed etichette. */
  create(): void {
    this.busy = true;
    const body = { ...this.request(this.newForm), codice: undefined, type: this.newCallType };
    this.callTemplateService.create(body).subscribe(template => {
      this.busy = false;
      this.mode = undefined;
      this.apiMessageService.sendMessage(MessageType.SUCCESS, this.translateService.instant('admin.call_templates.created'));
      this.router.navigate(['/manage-call'], { queryParams: { 'call-type': template.type, 'cmis:objectId': template.id } });
    }, () => this.busy = false);
  }

  edit(template: CallTemplate): void {
    this.editing = template.id;
    this.editForm = undefined;
    this.callTemplateService.detail(template.id).subscribe(detail => {
      this.editForm = { title: detail.title, description: detail.description || '', groups: detail.groups || [] };
    });
  }

  save(template: CallTemplate): void {
    this.busy = true;
    this.callTemplateService.update(template.id, this.request(this.editForm)).subscribe(() => {
      this.busy = false;
      this.editing = undefined;
      this.apiMessageService.sendMessage(MessageType.SUCCESS, this.translateService.instant('admin.call_templates.saved'));
      this.load();
    }, () => this.busy = false);
  }

  remove(template: CallTemplate): void {
    const body = this.translateService.instant('admin.call_templates.confirm_delete', { title: template.title });
    const ref = this.modalService.show(ModalConfirmComponent, { initialState: { body }, class: 'modal-dialog-centered' });
    ref.content.confirm.subscribe(() => {
      ref.hide();
      this.busy = true;
      this.callTemplateService.delete(template.id).subscribe(() => {
        this.busy = false;
        this.load();
      }, () => this.busy = false);
    });
  }

  addGroup(form: TemplateForm): void {
    const group = (form.group || '').trim();
    if (group && form.groups.indexOf(group) === -1) {
      form.groups = [...form.groups, group];
    }
    form.group = '';
  }

  removeGroup(form: TemplateForm, group: string): void {
    form.groups = form.groups.filter(g => g !== group);
  }

  private group(): void {
    const byType: { [key: string]: CallTemplate[] } = {};
    (this.templates || []).forEach(t => (byType[t.type] = byType[t.type] || []).push(t));
    this.grouped = Object.keys(byType)
      .map(type => ({ label: this.typeLabels[type] || type, items: byType[type] }))
      .sort((a, b) => this.translateService.instant(a.label).localeCompare(this.translateService.instant(b.label)));
  }

  private request(form: TemplateForm): CallTemplateRequest {
    return { codice: (form.codice || '').trim(), title: form.title, description: form.description, groups: form.groups };
  }

  private emptyForm(): TemplateForm {
    return { codice: '', title: '', description: '', groups: [] };
  }
}
