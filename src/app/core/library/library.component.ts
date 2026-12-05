import { Component, OnDestroy, OnInit } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute } from '@angular/router';
import { TranslateService } from '@ngx-translate/core';
import { Subscription, combineLatest } from 'rxjs';
import { switchMap } from 'rxjs/operators';
import { ConfigService } from '../config.service';
import { ModalService } from '../../shared/modal/modal.service';
import { ManageDocumentComponent } from '../document/manage-document.component';
import { ApiMessageService, MessageType } from '../api-message.service';
import { ObjectType } from '../../common/model/object-type.model';

/** Cartella di documenti restituita da GET /v1/library/folder. */
interface LibraryFolder {
  id: string;
  name: string;
  canCreate: boolean;
}

interface LibraryOrder {
  value: string;
  label: string;
  direction: 'asc' | 'desc';
}

/**
 * Pagine di documenti del legacy (documents/main.get e pta/main.get): Documentazione (manuali), Graduatorie, PTA e
 * Modelli per tipologia di bando. Elenco dei documenti di {concorsi}/documents/{cartella} con ricerca, ordinamento,
 * caricamento (per chi può scrivere nella cartella) e le azioni sui documenti dell'elenco comune.
 */
@Component({
  standalone: false,
  selector: 'app-library',
  template: `
    <div class="container py-4">
      <div class="mb-4">
        <h1 class="h2 text-primary mb-1">{{ title | translate }}</h1>
        <p *ngIf="subtitle" class="text-secondary mb-0">{{ subtitle | translate }}</p>
      </div>

      <div *ngIf="error" class="alert alert-warning" role="alert">{{ error | translate }}</div>

      <div class="row g-4" *ngIf="!error">
        <!-- ricerca -->
        <aside class="col-lg-4">
          <form class="card shadow-sm rounded library-filters" (ngSubmit)="apply()">
            <div class="card-body">
              <h2 class="h5 mb-3 d-flex align-items-center">
                <svg class="icon icon-sm icon-primary me-2"><use href="/bootstrap-italia/dist/svg/sprites.svg#it-search"></use></svg>
                {{ 'library.search' | translate }}
              </h2>
              <ng-container *ngIf="!pta; else ptaFilters">
                <div class="form-group">
                  <label for="lib-name" class="active">{{ 'library.filter.name' | translate }}</label>
                  <input id="lib-name" type="text" class="form-control" name="name" [(ngModel)]="form.name" autocomplete="off">
                </div>
                <div class="form-group">
                  <label for="lib-title" class="active">{{ 'library.filter.title' | translate }}</label>
                  <input id="lib-title" type="text" class="form-control" name="title" [(ngModel)]="form.title" autocomplete="off">
                </div>
                <div class="form-group">
                  <label for="lib-description" class="active">{{ 'library.filter.description' | translate }}</label>
                  <input id="lib-description" type="text" class="form-control" name="description" [(ngModel)]="form.description" autocomplete="off">
                </div>
                <div class="form-group">
                  <label for="lib-content" class="active">{{ 'library.filter.content' | translate }}</label>
                  <input id="lib-content" type="text" class="form-control" name="content" [(ngModel)]="form.content" autocomplete="off">
                </div>
              </ng-container>
              <ng-template #ptaFilters>
                <div class="form-group">
                  <label for="lib-codice" class="active">{{ 'library.pta.codice' | translate }}</label>
                  <input id="lib-codice" type="text" class="form-control" name="codice" [(ngModel)]="form.codice" autocomplete="off">
                </div>
                <div class="form-group">
                  <label for="lib-pta-descrizione" class="active">{{ 'library.pta.descrizione' | translate }}</label>
                  <input id="lib-pta-descrizione" type="text" class="form-control" name="ptaDescrizione" [(ngModel)]="form.ptaDescrizione" autocomplete="off">
                </div>
              </ng-template>
              <div class="select-wrapper form-group">
                <label for="lib-order">{{ 'library.order' | translate }}</label>
                <select id="lib-order" name="order" [(ngModel)]="orderIndex" (ngModelChange)="apply()">
                  <option *ngFor="let option of orders; let i = index" [ngValue]="i">{{ option.label | translate }}</option>
                </select>
              </div>
              <div class="d-flex flex-wrap gap-2">
                <button type="submit" class="btn btn-primary btn-sm btn-icon">
                  <svg class="icon icon-sm icon-white me-1"><use href="/bootstrap-italia/dist/svg/sprites.svg#it-search"></use></svg>
                  <span>{{ 'library.apply' | translate }}</span>
                </button>
                <button type="button" class="btn btn-outline-primary btn-sm" (click)="reset()">{{ 'library.reset' | translate }}</button>
              </div>
            </div>
          </form>
          <button *ngIf="folder?.canCreate" type="button" class="btn btn-success btn-sm btn-icon w-100 mt-3 justify-content-center" (click)="upload()">
            <svg class="icon icon-sm icon-white me-1"><use href="/bootstrap-italia/dist/svg/sprites.svg#it-upload"></use></svg>
            <span>{{ (pta ? 'library.pta.new' : 'library.upload') | translate }}</span>
          </button>
        </aside>

        <!-- documenti -->
        <section class="col-lg-8">
          <app-layout-wait [loaded]="!!folder"></app-layout-wait>
          <children-list *ngIf="folder" [parentId]="folder.id" [typeId]="typeId" [show_date]="'true'" [showDescription]="true"
                         [pta]="pta" [pageSize]="20" [filters]="filters"></children-list>
        </section>
      </div>
    </div>
  `,
  styles: [`
    .library-filters .form-group { margin-bottom: 1.5rem; }
  `]
})
export class LibraryComponent implements OnInit, OnDestroy {
  public title = '';
  public subtitle = '';
  public pta = false;
  public typeId = 'cmis:document';
  public folder: LibraryFolder;
  public error: string;
  public form: { [key: string]: string } = {};
  public filters: { [key: string]: any } = {};
  public orders: LibraryOrder[] = [];
  public orderIndex = 0;
  private subscription: Subscription;

  constructor(private route: ActivatedRoute,
              private httpClient: HttpClient,
              private configService: ConfigService,
              private modalService: ModalService,
              private translateService: TranslateService,
              private apiMessageService: ApiMessageService) {}

  ngOnInit(): void {
    this.subscription = combineLatest([this.route.data, this.route.queryParamMap]).subscribe(([data, params]) => {
      const folder = data['modelli'] ? params.get('folder') : data['folder'];
      this.pta = !!data['pta'];
      this.typeId = this.pta ? 'D:jconon_attachment_pta:document' : 'cmis:document';
      this.orders = this.pta ? [
        { value: 'jconon_attachment_pta:inizio', label: 'library.order_options.inizio', direction: 'desc' },
        { value: 'jconon_attachment_pta:codice', label: 'library.order_options.codice', direction: 'asc' },
        { value: 'jconon_attachment_pta:fine', label: 'library.order_options.fine', direction: 'desc' },
        { value: 'cmis:name', label: 'library.order_options.name', direction: 'asc' }
      ] : [
        { value: 'cmis:name', label: 'library.order_options.name', direction: 'asc' },
        { value: 'cmis:lastModificationDate', label: 'library.order_options.modified', direction: 'desc' },
        { value: 'cmis:creationDate', label: 'library.order_options.created', direction: 'desc' }
      ];
      this.orderIndex = 0;
      this.form = {};
      this.filters = this.buildFilters();
      if (data['modelli']) {
        const type = params.get('type');
        this.title = 'library.modelli.title';
        this.subtitle = type ? this.typeLabel(type) : '';
      } else {
        this.title = data['title'];
        this.subtitle = data['subtitle'] || '';
      }
      this.load(folder);
    });
  }

  ngOnDestroy(): void {
    if (this.subscription) {
      this.subscription.unsubscribe();
    }
  }

  apply(): void {
    this.filters = this.buildFilters();
  }

  reset(): void {
    this.form = {};
    this.orderIndex = 0;
    this.apply();
  }

  /** Carica un documento nella cartella (come il pulsante Upload / Nuovo PTA del legacy). */
  upload(): void {
    const ref = this.modalService.show(ManageDocumentComponent, {
      // PTA: il file è facoltativo (come nel legacy), conta la scheda con codice, descrizione e periodo
      initialState: { parentId: this.folder.id, typeId: this.typeId, upload: true, fileRequired: !this.pta }, class: 'modal-lg'
    });
    ref.content.event.subscribe((document: any) => {
      this.translateService.get('message.document.upload.success', { value: document && document.name })
        .subscribe(label => this.apiMessageService.sendMessage(MessageType.SUCCESS, label));
      this.apply();
    });
  }

  private load(folder: string): void {
    this.folder = null;
    this.error = null;
    if (!folder) {
      this.error = 'library.not_found';
      return;
    }
    this.configService.getApiBase().pipe(
      switchMap(apiBase => this.httpClient.get<LibraryFolder>(apiBase + '/v1/library/folder', { params: { folder } }))
    ).subscribe(result => this.folder = result, error => {
      this.error = error && error.status === 401 ? 'library.login' : error && error.status === 403 ? 'library.forbidden' : 'library.not_found';
    });
  }

  private buildFilters(): { [key: string]: any } {
    const order = this.orders[this.orderIndex] || this.orders[0];
    const filters: { [key: string]: any } = { order: order && order.value, direction: order && order.direction };
    Object.keys(this.form).forEach(key => {
      const value = (this.form[key] || '').trim();
      if (value) {
        filters[key] = value;
      }
    });
    return filters;
  }

  private typeLabel(key: string): string {
    const translated = this.translateService.instant(key);
    return translated && translated !== key ? translated : ObjectType.readable(key);
  }
}
