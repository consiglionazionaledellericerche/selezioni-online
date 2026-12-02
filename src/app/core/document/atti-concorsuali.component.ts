import { ChangeDetectorRef, Component, ElementRef, NgZone, OnDestroy, OnInit, ViewChild, inject } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { Subject, Subscription } from 'rxjs';
import { debounceTime, distinctUntilChanged } from 'rxjs/operators';
import { AllowableAction } from '../../common/model/allowableaction.enum';
import { Document } from '../../common/model/document.model';
import { ModalService } from '../../shared/modal/modal.service';
import { ModalConfirmComponent } from '../../shared/tags/wizard/modal-confirm.component';
import { ShowMetadataComponent } from '../../shared/tags/show/show-metadata.component';
import { ApiMessageService, MessageType } from '../api-message.service';
import { ApplicationOperationsService } from '../application/application-operations.service';
import { Attachment } from '../children/attachment.model';
import { AttachmentFormat } from '../children/attachment-format';
import { AttiConcorsualiPage, AttoConcorsuale, ChildrenService } from '../children/children.service';
import { DocumentService } from './document.service';
import { DocumentPermissionsModalComponent } from './actions/document-permissions-modal.component';
import { SendAttachmentModalComponent } from './actions/send-attachment-modal.component';
import { ManageDocumentComponent } from './manage-document.component';

/**
 * Atti concorsuali di tutti i bandi (documenti di tipo "Atti Concorsuali"), riservati agli amministratori e al gruppo
 * CONCORSI. Per ogni documento si vede il bando di riferimento e si hanno le azioni sul documento: scarica, scheda,
 * modifica, sostituisci il file, autorizzazioni, spedisci ai candidati, elimina. Scroll infinito.
 */
@Component({
  selector: 'app-atti-concorsuali',
  standalone: true,
  imports: [DatePipe, FormsModule, RouterLink, TranslatePipe],
  template: `
    <nav class="breadcrumb-container pt-3" aria-label="Percorso di navigazione">
      <ol class="breadcrumb p-0 mb-0">
        <li class="breadcrumb-item"><a routerLink="/">{{ 'layout.home' | translate }}</a><span class="separator">/</span></li>
        <li class="breadcrumb-item active" aria-current="page">{{ 'atti_concorsuali.title' | translate }}</li>
      </ol>
    </nav>

    <div class="row row-title pt-3 pb-2">
      <div class="border-bottom border-primary pb-3">
        <h1 class="h2 text-primary d-flex align-items-center gap-2 mb-1">
          {{ 'atti_concorsuali.title' | translate }}
          @if (loaded) { <span class="badge rounded-pill bg-primary">{{ total }}</span> }
        </h1>
        <p class="mb-0 text-secondary">{{ 'atti_concorsuali.subtitle' | translate }}</p>
      </div>
    </div>

    <div class="atti-toolbar my-3">
      <div class="atti-search">
        <svg class="icon icon-sm" aria-hidden="true"><use href="/bootstrap-italia/dist/svg/sprites.svg#it-search"></use></svg>
        <input type="search" [ngModel]="search" (ngModelChange)="onSearch($event)" [ngModelOptions]="{standalone: true}"
               [placeholder]="'atti_concorsuali.search' | translate" [attr.aria-label]="'atti_concorsuali.search' | translate">
      </div>
      <div class="atti-sort">
        <label for="atti-order" class="atti-label mb-0">{{ 'atti_concorsuali.sort.label' | translate }}</label>
        <select id="atti-order" class="form-select form-select-sm" [ngModel]="order" (ngModelChange)="onOrder($event)"
                [ngModelOptions]="{standalone: true}">
          @for (option of orders; track option.value) {
            <option [value]="option.value">{{ 'atti_concorsuali.sort.' + option.key | translate }}</option>
          }
        </select>
        <button type="button" class="btn btn-outline-primary btn-sm" (click)="toggleDirection()"
                [attr.aria-label]="'atti_concorsuali.sort.' + direction | translate" [title]="'atti_concorsuali.sort.' + direction | translate">
          <svg class="icon icon-xs icon-primary me-1" aria-hidden="true">
            <use [attr.href]="'/bootstrap-italia/dist/svg/sprites.svg#' + (direction === 'asc' ? 'it-arrow-up' : 'it-arrow-down')"></use>
          </svg>{{ 'atti_concorsuali.sort.' + direction | translate }}
        </button>
      </div>
    </div>

    @if (!loaded) {
      <div class="d-flex justify-content-center my-4">
        <div class="progress-spinner progress-spinner-active progress-spinner-sm"><span class="visually-hidden">{{ 'layout.loading' | translate }}</span></div>
      </div>
    } @else if (failed) {
      <div class="alert alert-danger" role="alert">{{ 'atti_concorsuali.error' | translate }}</div>
    } @else if (items.length === 0) {
      <div class="alert alert-info" role="alert">{{ 'atti_concorsuali.none' | translate }}</div>
    } @else {
      <ul class="list-unstyled mb-0 atti-list">
        @for (row of items; track row.document.objectId) {
          <li class="atti-item">
            <svg class="icon atti-icon" [class]="'icon atti-icon ' + iconClass(row.document)" aria-hidden="true">
              <use [attr.href]="'/bootstrap-italia/dist/svg/sprites.svg#' + icon(row.document)"></use>
            </svg>
            <div class="atti-body">
              <div class="atti-call">
                <span class="atti-label">{{ 'atti_concorsuali.call' | translate }}</span>
                @if (row.callId) {
                  <a [routerLink]="['/call-detail']" [queryParams]="{ callId: row.callId }">{{ row.callCode || row.callName }}</a>
                } @else {
                  <span class="text-secondary">{{ 'atti_concorsuali.call_unknown' | translate }}</span>
                }
              </div>
              @if (hasContent(row.document)) {
                <button type="button" class="btn btn-link p-0 atti-name text-start" (click)="download(row.document)">
                  {{ row.document.name }}
                  <svg class="icon icon-xs icon-primary ms-1" aria-hidden="true"><use href="/bootstrap-italia/dist/svg/sprites.svg#it-download"></use></svg>
                </button>
              } @else {
                <span class="atti-name">{{ row.document.name }}</span>
              }
              @if (row.document.title && row.document.title !== row.document.name) {
                <div class="atti-title">{{ row.document.title }}</div>
              }
              <div class="atti-meta">
                @if (validDate(row.document.lastModificationDate)) {
                  <span><svg class="icon icon-xs" aria-hidden="true"><use href="/bootstrap-italia/dist/svg/sprites.svg#it-calendar"></use></svg>
                    {{ row.document.lastModificationDate | date:'dd/MM/yyyy HH:mm' }}</span>
                }
                @if (hasContent(row.document)) {
                  <span>{{ format(row.document) }} · {{ row.document.getFileSize() }}</span>
                }
                @if (version(row.document)) {
                  <span>{{ 'layout.attachments.version' | translate }} {{ version(row.document) }}</span>
                }
              </div>
              <div class="atti-actions" role="group" [attr.aria-label]="'actions' | translate">
                @if (hasContent(row.document)) {
                  <button type="button" class="btn btn-link btn-sm p-0" (click)="download(row.document)">
                    <svg class="icon icon-xs icon-primary me-1"><use href="/bootstrap-italia/dist/svg/sprites.svg#it-download"></use></svg>{{ 'atti_concorsuali.download' | translate }}
                  </button>
                }
                <button type="button" class="btn btn-link btn-sm p-0" (click)="show(row.document)">
                  <svg class="icon icon-xs icon-primary me-1"><use href="/bootstrap-italia/dist/svg/sprites.svg#it-password-visible"></use></svg>{{ 'show' | translate }}
                </button>
                @if (row.document.canEdit()) {
                  <button type="button" class="btn btn-link btn-sm p-0" (click)="edit(row.document)">
                    <svg class="icon icon-xs icon-primary me-1"><use href="/bootstrap-italia/dist/svg/sprites.svg#it-pencil"></use></svg>{{ 'edit' | translate }}
                  </button>
                }
                @if (canReplace(row.document)) {
                  <button type="button" class="btn btn-link btn-sm p-0" (click)="replaceInput.click()">
                    <svg class="icon icon-xs icon-primary me-1"><use href="/bootstrap-italia/dist/svg/sprites.svg#it-upload"></use></svg>{{ 'document.replace' | translate }}
                  </button>
                  <input #replaceInput type="file" class="d-none" (change)="replace(row.document, $event)">
                }
                @if (canAcl(row.document)) {
                  <button type="button" class="btn btn-link btn-sm p-0" (click)="permissions(row.document)">
                    <svg class="icon icon-xs icon-primary me-1"><use href="/bootstrap-italia/dist/svg/sprites.svg#it-locked"></use></svg>{{ 'document.permissions.title' | translate }}
                  </button>
                }
                @if (row.callId) {
                  <button type="button" class="btn btn-link btn-sm p-0" (click)="send(row)">
                    <svg class="icon icon-xs icon-primary me-1"><use href="/bootstrap-italia/dist/svg/sprites.svg#it-mail"></use></svg>{{ 'document.send.title' | translate }}
                  </button>
                }
                @if (row.document.canDelete()) {
                  <button type="button" class="btn btn-link btn-sm p-0 text-danger" (click)="remove(row)">
                    <svg class="icon icon-xs icon-danger me-1"><use href="/bootstrap-italia/dist/svg/sprites.svg#it-delete"></use></svg>{{ 'delete' | translate }}
                  </button>
                }
              </div>
            </div>
          </li>
        }
      </ul>
      <!-- sentinella dello scroll infinito -->
      <div #sentinel class="atti-sentinel" aria-hidden="true"></div>
      @if (loadingMore) {
        <div class="d-flex align-items-center justify-content-center gap-2 small text-secondary py-3">
          <div class="progress-spinner progress-spinner-active progress-spinner-sm"></div>{{ 'layout.loading' | translate }}
        </div>
      } @else if (hasMore) {
        <div class="text-center py-3">
          <button type="button" class="btn btn-outline-primary btn-sm" (click)="loadMore()">{{ 'layout.attachments.load_more' | translate }}</button>
        </div>
      } @else if (total > pageSize) {
        <p class="text-center small text-secondary my-3">{{ 'layout.list_end' | translate }}</p>
      }
    }
  `,
  styles: [`
    .atti-toolbar { display: flex; flex-wrap: wrap; align-items: center; gap: .75rem 1.5rem; }
    .atti-sort { display: flex; align-items: center; gap: .5rem; }
    .atti-sort .form-select { width: auto; }
    .atti-search { display: flex; align-items: center; gap: .4rem; flex: 1; min-width: 14rem; max-width: 32rem; padding: .3rem .6rem;
      border: 1px solid #d9dadb; border-radius: 4px; background: #fff; }
    .atti-search .icon { fill: #5d7083; flex-shrink: 0; }
    .atti-search input { border: 0; outline: 0; width: 100%; font-size: .95rem; background: transparent; }
    .atti-list { display: flex; flex-direction: column; }
    .atti-item { display: flex; gap: 1rem; padding: .9rem 0; border-top: 1px solid #e3e8ee; }
    .atti-item:first-child { border-top: 0; }
    .atti-icon { flex-shrink: 0; width: 2.25rem; height: 2.25rem; margin-top: .15rem; }
    .atti-body { min-width: 0; flex: 1; }
    .atti-label { font-size: .75rem; font-weight: 700; text-transform: uppercase; letter-spacing: .04em; color: #5d7083; margin-right: .5rem; }
    .atti-call { margin-bottom: .1rem; font-weight: 600; }
    .atti-name { font-weight: 600; font-size: 1rem; word-break: break-word; }
    .atti-title { font-size: .95rem; color: #17324d; margin-top: .15rem; }
    .atti-meta { display: flex; flex-wrap: wrap; gap: .35rem 1.25rem; margin-top: .35rem; font-size: .85rem; color: #5d7083; }
    .atti-meta .icon { width: .9rem; height: .9rem; fill: #5d7083; vertical-align: -2px; }
    .atti-actions { display: flex; flex-wrap: wrap; gap: .25rem 1.25rem; margin-top: .5rem; }
    .atti-sentinel { height: 1px; }
    .icon-pdf { fill: #d9364f; } .icon-doc { fill: var(--app-primary); } .icon-sheet { fill: #008758; } .icon-other { fill: #5d7083; }
  `]
})
export class AttiConcorsualiComponent implements OnInit, OnDestroy {
  public static ROUTE = 'atti-concorsuali';

  public items: AttoConcorsuale[] = [];
  public total = 0;
  public search = '';
  /** Ordinamento (predefinito: dimensione, dal più grande); il tipo di file ordina per PDF, DOCX, ZIP... */
  public order = 'cmis:contentStreamLength';
  public direction: 'asc' | 'desc' = 'desc';
  public readonly orders = [
    { key: 'size', value: 'cmis:contentStreamLength' },
    { key: 'name', value: 'cmis:name' },
    { key: 'created', value: 'cmis:creationDate' },
    { key: 'type', value: 'cmis:contentStreamMimeType' }
  ];
  public loaded = false;
  public failed = false;
  public hasMore = false;
  public loadingMore = false;
  /** Documenti per blocco di scroll. */
  public readonly pageSize = 20;

  private readonly children = inject(ChildrenService);
  private readonly documentService = inject(DocumentService);
  private readonly operations = inject(ApplicationOperationsService);
  private readonly modalService = inject(ModalService);
  private readonly messages = inject(ApiMessageService);
  private readonly translate = inject(TranslateService);
  private readonly changeDetector = inject(ChangeDetectorRef);
  private readonly zone = inject(NgZone);
  private readonly search$ = new Subject<string>();
  private readonly subscriptions = new Subscription();
  private nextPage = 0;
  private request = 0;
  private observer: IntersectionObserver;
  private sentinelVisible = false;

  /** La sentinella compare solo con l'elenco: l'osservatore si collega e si scollega con lei. */
  @ViewChild('sentinel') set sentinel(element: ElementRef<HTMLElement>) {
    this.observer?.disconnect();
    this.observer = undefined;
    this.sentinelVisible = false;
    if (element && typeof IntersectionObserver !== 'undefined') {
      this.observer = new IntersectionObserver(entries => {
        this.sentinelVisible = entries.some(entry => entry.isIntersecting);
        if (this.sentinelVisible) {
          this.zone.run(() => this.loadMore());
        }
      }, { rootMargin: '300px' });
      this.observer.observe(element.nativeElement);
    }
  }

  ngOnInit(): void {
    this.subscriptions.add(this.search$.pipe(debounceTime(400), distinctUntilChanged()).subscribe(() => this.reload()));
    this.reload();
  }

  ngOnDestroy(): void {
    this.subscriptions.unsubscribe();
    this.observer?.disconnect();
  }

  onSearch(value: string): void {
    this.search = value;
    this.search$.next((value || '').trim());
  }

  onOrder(value: string): void {
    this.order = value;
    this.reload();
  }

  toggleDirection(): void {
    this.direction = this.direction === 'asc' ? 'desc' : 'asc';
    this.reload();
  }

  /** Riparte dal primo blocco (ricerca cambiata o documento modificato). */
  reload(): void {
    this.request++;
    this.nextPage = 0;
    this.hasMore = false;
    this.loadingMore = false;
    this.failed = false;
    this.loaded = false;
    this.items = [];
    this.loadMore();
  }

  /** Blocco successivo di documenti (dallo scroll o dal pulsante). */
  loadMore(): void {
    if (this.loadingMore || (this.loaded && !this.hasMore)) {
      return;
    }
    this.loadingMore = this.loaded;
    const request = this.request;
    const filters = { name: (this.search || '').trim(), order: this.order, direction: this.direction };
    this.children.attiConcorsuali(this.nextPage, this.pageSize, filters).subscribe((page: AttiConcorsualiPage) => {
      if (request !== this.request) {
        return;
      }
      this.items = this.items.concat(page.items || []);
      this.total = Math.max(page.count || 0, this.items.length);
      this.nextPage++;
      this.hasMore = (page.items || []).length > 0 &&
        (page.hasMoreItems !== undefined && page.hasMoreItems !== null ? page.hasMoreItems : this.items.length < this.total);
      this.loaded = true;
      this.loadingMore = false;
      this.changeDetector.markForCheck();
      // se la sentinella è ancora visibile (schermo alto, pochi documenti) si prosegue
      setTimeout(() => {
        if (this.sentinelVisible && request === this.request) {
          this.loadMore();
        }
      });
    }, () => {
      if (request === this.request) {
        this.failed = !this.items.length;
        this.hasMore = false;
        this.loaded = true;
        this.loadingMore = false;
        this.changeDetector.markForCheck();
      }
    });
  }

  /* Presentazione */

  icon(item: Attachment): string { return AttachmentFormat.icon(item); }
  iconClass(item: Attachment): string { return AttachmentFormat.iconClass(item); }
  format(item: Attachment): string { return AttachmentFormat.format(item); }
  version(item: Attachment): string { return AttachmentFormat.version(item); }
  hasContent(item: Attachment): boolean { return AttachmentFormat.hasContent(item); }
  validDate(value: any): boolean { return AttachmentFormat.validDate(value); }

  /* Azioni sul documento (stesse regole degli allegati del bando) */

  canReplace(item: Attachment): boolean {
    return item.hasAllowableActions(AllowableAction.CAN_SET_CONTENT_STREAM) || item.canEdit();
  }

  canAcl(item: Attachment): boolean {
    return item.hasAllowableActions(AllowableAction.CAN_APPLY_ACL);
  }

  download(item: Attachment): void {
    this.children.getBlob('/rest/content?nodeRef=' + item.objectId, item.name);
  }

  show(item: Attachment): void {
    this.modalService.show(ShowMetadataComponent, { initialState: { cmisObject: item }, class: 'modal-lg' });
  }

  edit(item: Attachment): void {
    const ref = this.modalService.show(ManageDocumentComponent,
      { initialState: { entity: item, typeId: item.objectTypeId }, animated: true, class: 'modal-lg' });
    ref.content.event.subscribe((document: Document) => {
      this.success('message.document.upload.success', document.name);
      this.reload();
    });
  }

  /** Nuova versione del documento con il file scelto. */
  replace(item: Attachment, event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files && input.files.length ? input.files[0] : null;
    input.value = '';
    if (!file) {
      return;
    }
    this.operations.updateDocument(file, { 'cmis:objectId': item.objectId, 'cmis:objectTypeId': item.objectTypeId })
      .subscribe(() => {
        this.success('message.document.upload.success', file.name);
        this.reload();
      });
  }

  permissions(item: Attachment): void {
    this.modalService.show(DocumentPermissionsModalComponent,
      { initialState: { objectId: item.objectId, name: item.name }, class: 'modal-lg' });
  }

  send(row: AttoConcorsuale): void {
    this.modalService.show(SendAttachmentModalComponent,
      { initialState: { callId: row.callId, objectId: row.document.objectId, name: row.document.name }, class: 'modal-dialog-centered' });
  }

  remove(row: AttoConcorsuale): void {
    this.translate.get('message.document.delete.confirm', { value: row.document.name }).subscribe(body => {
      const ref = this.modalService.show(ModalConfirmComponent,
        { initialState: { body }, animated: true, class: 'modal-dialog-centered' });
      ref.content.confirm.subscribe(() => {
        this.documentService.deleteDocument(row.document.getObjectId()).subscribe(() => {
          this.success('message.document.delete.success');
          // l'elenco resta dov'è: si toglie solo la riga eliminata
          this.items = this.items.filter(item => item !== row);
          this.total = Math.max(this.total - 1, this.items.length);
          this.changeDetector.markForCheck();
        });
      });
    });
  }

  private success(key: string, value?: string): void {
    this.translate.get(key, { value }).subscribe(label => this.messages.sendMessage(MessageType.SUCCESS, label));
  }
}
