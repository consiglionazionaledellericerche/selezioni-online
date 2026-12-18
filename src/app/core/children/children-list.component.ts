import { HttpClient } from '@angular/common/http';
import { AllowableAction } from '../../common/model/allowableaction.enum';
import { DocumentPermissionsModalComponent } from '../document/actions/document-permissions-modal.component';
import { SendAttachmentModalComponent } from '../document/actions/send-attachment-modal.component';
import { ApplicationOperationsService } from '../application/application-operations.service';
import { ManageCallService } from '../call/manage-call.service';
import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnChanges, OnInit, Input, Output, EventEmitter, SimpleChanges, inject } from '@angular/core';
import { CommonListComponent} from '../../common/controller/common-list.component';
import { ActivatedRoute, Router} from '@angular/router';
import { FormControl, FormGroup} from '@angular/forms';
import { NavigationService} from '../../core/navigation.service';
import { Attachment } from './attachment.model';
import { TranslateService} from '@ngx-translate/core';
import { ChildrenService} from './children.service';
import { switchMap} from 'rxjs/operators';
import { ConfigService} from '../config.service';
import { ApiMessageService, MessageType} from '../api-message.service';
import { ObjectTypeService } from '../object-type.service';
import { Observable, of } from 'rxjs';
import { DocumentService } from '../document/document.service';
import { CmisObject } from '../../common/model/cmisobject.model';
import { ManageDocumentComponent } from '../document/manage-document.component';
import { Document } from '../../common/model/document.model';
import { ModalRef, ModalService } from '../../shared/modal/modal.service';
import { ModalConfirmComponent } from '../../shared/tags/wizard/modal-confirm.component';

@Component({
  standalone: false,
  selector: 'children-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template:
  `
    <!-- List -->
    <app-list-layout [loading]="loading" [items]="items" [page]="getPage()"
                     [count]="count" [page_offset]="loadAll ? count : (pageSize || service.getPageOffset())" (onChangePage)="onChangePage($event)">
      <li *ngFor="let item of items" class="doc-item">
        <app-list-item-document [item]="item" (onDelete)="onDelete(item)" (onEdit)="onEdit(item)">
          <div class="doc-file">
            <svg class="icon doc-icon" [class]="'icon doc-icon ' + iconClass(item)" aria-hidden="true">
              <use [attr.href]="'/bootstrap-italia/dist/svg/sprites.svg#' + icon(item)"></use>
            </svg>
            <div class="doc-text">
              <!-- PTA: il titolo è il codice; l'eventuale file allegato si scarica dalla riga sotto -->
              <span *ngIf="pta; else docTitle" class="doc-name">{{ item.ptaCodice || item.name }}</span>
              <ng-template #docTitle>
              <button *ngIf="hasContent(item); else linkOnly" type="button" class="btn btn-link p-0 doc-name text-start"
                      (click)="getBlob(item.objectId, item.name)">
                {{ item.name }}
              </button>
              </ng-template>
              <!-- documento con il solo link esterno (nessun file): il nome è il titolo, il link si apre -->
              <ng-template #linkOnly>
                <!-- senza file (es. schede anonime): titolo dai dati della scheda invece del nome generato -->
                <span class="doc-name">{{ item.schedaTitle?.() || item.title || item.name }}</span>
                <div *ngIf="item.schedaKind?.() as kind" class="doc-scheda small text-secondary">
                  <ng-container *ngIf="kind === 'period'">
                    <ng-container *ngIf="item.schedaInizio">{{ 'scheda.from' | translate }} {{ item.schedaInizio | date:'dd/MM/yyyy' }}</ng-container>
                    <ng-container *ngIf="item.schedaFine && !item.isInCorso()"> {{ 'scheda.to' | translate }} {{ item.schedaFine | date:'dd/MM/yyyy' }}</ng-container>
                    <span *ngIf="item.isInCorso()" class="badge bg-success ms-1">{{ 'scheda.in_corso' | translate }}</span>
                  </ng-container>
                  <ng-container *ngIf="kind === 'dottorato'">
                    {{ item.dottoratoUniversita }}<ng-container *ngIf="item.dottoratoData"> · {{ item.dottoratoData | date:'dd/MM/yyyy' }}</ng-container>
                  </ng-container>
                  <ng-container *ngIf="kind === 'laurea'">
                    {{ item.laureaIstituto }}<ng-container *ngIf="item.laureaData"> · {{ item.laureaData | date:'dd/MM/yyyy' }}</ng-container>
                  </ng-container>
                </div>
                <!-- scheda senza file: inizio della descrizione dell'attività -->
                <div *ngIf="noFile && item.schedaTesto?.() as testo" class="doc-scheda-text" [title]="testo">{{ testo }}</div>
              </ng-template>
              <div class="doc-type">
                {{ item.objectTypeId | translate }}<ng-container *ngIf="item.title && item.title !== item.name"> · {{ item.title }}</ng-container>
              </div>
              <!-- descrizione del documento (pagine di documenti) e dati del PTA -->
              <div *ngIf="showDescription && item.description && item.description !== item.title" class="doc-description">{{ item.description }}</div>
              <div *ngIf="pta && (item.ptaDescrizione || item.ptaInizio || item.ptaFine)" class="doc-pta">
                <span *ngIf="item.ptaDescrizione">{{ item.ptaDescrizione }}</span>
                <span *ngIf="item.ptaInizio || item.ptaFine" class="text-secondary">
                  {{ item.ptaInizio | date:'dd/MM/yyyy' }}<ng-container *ngIf="item.ptaFine"> – {{ item.ptaFine | date:'dd/MM/yyyy' }}</ng-container>
                </span>
              </div>
              <!-- PTA con file allegato: nome del file e download -->
              <div *ngIf="pta && hasContent(item)" class="doc-pta-file">
                <button type="button" class="btn btn-link btn-sm p-0 text-start" (click)="getBlob(item.objectId, item.name)">
                  <svg class="icon icon-xs icon-primary me-1" aria-hidden="true"><use href="/bootstrap-italia/dist/svg/sprites.svg#it-download"></use></svg>{{ item.name }}
                </button>
              </div>
              <div class="doc-meta">
                <span *ngIf="hasContent(item)">{{ format(item) }} · {{ item.getFileSize() }}</span>
                <span *ngIf="pta && !hasContent(item)" class="text-secondary">{{ 'library.pta.no_file' | translate }}</span>
                <span *ngIf="!hasContent(item) && linkOf(item) as link">
                  <svg class="icon icon-xs icon-primary" aria-hidden="true"><use href="/bootstrap-italia/dist/svg/sprites.svg#it-link"></use></svg>
                  <a [href]="link" target="_blank" rel="noopener noreferrer">{{ link }}</a>
                </span>
                <span *ngIf="show_date && validDate(item.lastModificationDate)">
                  <svg class="icon icon-xs" aria-hidden="true"><use href="/bootstrap-italia/dist/svg/sprites.svg#it-calendar"></use></svg>
                  {{ item.lastModificationDate | date:'dd/MM/yyyy HH:mm' }}
                </span>
                <span *ngIf="version(item)">{{ 'layout.attachments.version' | translate }} {{ version(item) }}</span>
              </div>
              <!-- PTA: bandi collegati ed estrazione Excel dei soli bandi di questo PTA -->
              <app-pta-calls *ngIf="pta" [ptaId]="item.objectId"></app-pta-calls>
              <!-- azioni degli allegati del bando (come nel legacy: aggiorna, autorizzazioni, spedisci allegato) -->
              <div *ngIf="callId" class="doc-macro">
                <button *ngIf="canReplace(item)" type="button" class="btn btn-link btn-sm p-0" (click)="replaceInput.click()">
                  <svg class="icon icon-xs icon-primary me-1"><use href="/bootstrap-italia/dist/svg/sprites.svg#it-upload"></use></svg>{{'document.replace' | translate}}
                </button>
                <input #replaceInput type="file" class="d-none" (change)="replace(item, $event)">
                <button *ngIf="canAcl(item)" type="button" class="btn btn-link btn-sm p-0" (click)="permissions(item)">
                  <svg class="icon icon-xs icon-primary me-1"><use href="/bootstrap-italia/dist/svg/sprites.svg#it-locked"></use></svg>{{'document.permissions.title' | translate}}
                </button>
                <button type="button" class="btn btn-link btn-sm p-0" (click)="sendToCandidates(item)">
                  <svg class="icon icon-xs icon-primary me-1"><use href="/bootstrap-italia/dist/svg/sprites.svg#it-mail"></use></svg>{{'document.send.title' | translate}}
                </button>
              </div>
              <div *ngIf="macroCallId" class="doc-macro">
                <button type="button" class="btn btn-link btn-sm p-0" (click)="linkToChildren(item)">
                  <svg class="icon icon-xs icon-primary me-1"><use href="/bootstrap-italia/dist/svg/sprites.svg#it-link"></use></svg>{{'call_manage.attachments.link_children' | translate}}
                </button>
                <button type="button" class="btn btn-link btn-sm p-0" (click)="copyToChildren(item)">
                  <svg class="icon icon-xs icon-primary me-1"><use href="/bootstrap-italia/dist/svg/sprites.svg#it-copy"></use></svg>{{'call_manage.attachments.copy_children' | translate}}
                </button>
              </div>
            </div>
          </div>
        </app-list-item-document>
      </li>
    </app-list-layout>
  `,
  styles: [`
    .doc-item { list-style: none; border-bottom: 1px solid #e3e8ee; }
    .doc-item:last-child { border-bottom: 0; }
    .doc-scheda-text { margin-top: .25rem; font-size: .85rem; color: #455b71; display: -webkit-box; -webkit-line-clamp: 2;
      -webkit-box-orient: vertical; overflow: hidden; max-width: 60rem; }
    .doc-file { display: flex; gap: .9rem; align-items: flex-start; min-width: 0; }
    .doc-icon { flex-shrink: 0; width: 2.25rem; height: 2.25rem; margin-top: .1rem; }
    .doc-text { min-width: 0; }
    .doc-name { font-weight: 600; font-size: 1rem; word-break: break-word; }
    .doc-type { font-size: .85rem; color: #455b71; margin-top: .1rem; }
    .doc-meta { display: flex; flex-wrap: wrap; gap: .25rem 1.25rem; margin-top: .3rem; font-size: .85rem; color: #5d7083; }
    .doc-meta .icon { width: .9rem; height: .9rem; fill: #5d7083; vertical-align: -2px; }
    .doc-macro { display: flex; flex-wrap: wrap; gap: .25rem 1.25rem; margin-top: .4rem; }
    .doc-description { font-size: .9rem; color: #33485c; margin-top: .25rem; }
    .doc-pta-file { margin-top: .25rem; font-size: .9rem; }
    .doc-pta { display: flex; flex-wrap: wrap; gap: .25rem 1rem; margin-top: .25rem; font-size: .9rem; }
    .icon-pdf { fill: #d9364f; } .icon-doc { fill: var(--app-primary); } .icon-sheet { fill: #008758; } .icon-other { fill: #5d7083; }
  `]
})
export class ChildrenListComponent extends CommonListComponent<Attachment> implements OnInit, OnChanges {

  public items: Attachment[] = [];

  @Input() parentId: string;
  @Input() typeId: string;
  @Input() queryName: string;
  @Input() show_date: string;
  /** Se valorizzato (id del bando) mostra le azioni sugli allegati del bando: aggiorna, autorizzazioni, spedisci. */
  @Input() callId: string;
  /** Se valorizzato (id del macro-bando) mostra le azioni per collegare o copiare l'allegato nei bandi figli. */
  @Input() macroCallId: string;
  /**
   * Filtri e ordinamento delle pagine di documenti (name, title, description, content, codice, ptaDescrizione,
   * order, direction): cambiandoli l'elenco si ricarica.
   */
  @Input() filters: { [key: string]: any };
  /** Documenti per pagina (altrimenti quelli del servizio). */
  @Input() pageSize: number;
  /** Mostra la descrizione del documento (cm:description). */
  @Input() showDescription = false;
  /** Documenti del PTA: mostra codice, descrizione e periodo. */
  @Input() pta = false;

  /**
   * Tipologie senza file (schede anonime: esperienze, dottorati...): come nel legacy (requiresFile/showFile false)
   * non si mostra né si carica un file; il titolo e le informazioni vengono dai dati della scheda.
   */
  @Input() noFile = false;
  private static readonly FILTER_KEYS = ['name', 'title', 'description', 'content', 'codice', 'ptaDescrizione', 'order', 'direction'];
  /** Se true l'elenco mostra tutti i documenti in un'unica pagina (senza paginazione). */
  @Input() loadAll = false;
  bsModalRef: ModalRef;

  public constructor(public service: ChildrenService,
                     protected documentService: DocumentService,  
                     private modalService: ModalService,                   
                     protected configService: ConfigService,
                     protected apiMessageService: ApiMessageService,
                     protected route: ActivatedRoute,
                     protected objectTypeService: ObjectTypeService,
                     protected router: Router,
                     protected changeDetector: ChangeDetectorRef,
                     private operationsService: ApplicationOperationsService,
                     protected navigationService: NavigationService,
                     protected translateService: TranslateService,
                     protected manageCallService: ManageCallService) {
    super(service, route, router, changeDetector, navigationService);
  }

  /** Numero di documenti dell'elenco (per tipologia), dopo ogni caricamento. */
  @Output() counted = new EventEmitter<number>();

  public setItems(items: Attachment[]) {
    setTimeout(() => this.counted.emit(this.count));
    this.items = items;
  }

  public getItems(): Attachment[] {
    return this.items;
  }

  public beforeOnInit(): Observable<any> {
    if (this.queryName === undefined && this.typeId !== undefined) {
      return this.objectTypeService.type(this.typeId).pipe(switchMap((result) => {
        this.queryName = result.queryName;
        return of(null);
      }));
    } else {
      return of(null);
    } 
  }
  
  public onDelete(cmisObject: CmisObject) {
    this.translateService.get('message.document.delete.confirm', {value : cmisObject.name}).subscribe((label) => {
      const initialState = {
        'body': label
      };
      this.bsModalRef = this.modalService.show(ModalConfirmComponent, Object.assign({initialState}, { animated: true, class: 'modal-dialog-centered' }));
      this.bsModalRef.content.confirm.subscribe(() => {
        this.documentService.deleteDocument(cmisObject.getObjectId()).subscribe((result) => {
          this.translateService.get('message.document.delete.success').subscribe((label) => {
            this.apiMessageService.sendMessage(MessageType.SUCCESS, label);
          });
          this.loadList();
        });  
      });      
    });
  }

  public linkToChildren(item: Attachment) {
    this.manageCallService.linkAttachmentToChildren(this.macroCallId, item.getObjectId()).subscribe((result) => {
      this.translateService.get('call_manage.attachments.done', {value: result.count}).subscribe((label) => {
        this.apiMessageService.sendMessage(MessageType.SUCCESS, label);
      });
    });
  }

  public copyToChildren(item: Attachment) {
    this.manageCallService.copyAttachmentToChildren(this.macroCallId, item.getObjectId()).subscribe((result) => {
      this.translateService.get('call_manage.attachments.done', {value: result.count}).subscribe((label) => {
        this.apiMessageService.sendMessage(MessageType.SUCCESS, label);
      });
    });
  }

  private readonly httpClient = inject(HttpClient);
  private readonly links: { [objectId: string]: string } = {};

  /** Documento con contenuto (file); senza, è un documento con il solo link esterno. */
  hasContent(item: Attachment): boolean {
    return !this.noFile && Number((item as any).contentStreamLength) > 0;
  }

  /** Link esterno del documento (proprietà "...:link"), letto una volta dai metadati completi. */
  linkOf(item: Attachment): string {
    const id = item.objectId;
    if (!(id in this.links)) {
      this.links[id] = null;
      this.configService.getApiBase().pipe(
        switchMap(apiBase => this.httpClient.get<any>(apiBase + '/v1/document/metadata', { params: { id } }))
      ).subscribe(properties => {
        const key = Object.keys(properties || {}).find(k => /:link$/.test(k) && properties[k]);
        const value = key ? String(properties[key]).trim() : null;
        this.links[id] = value && /^https?:\/\//i.test(value) ? value : null;
        this.changeDetector.markForCheck();
      }, () => this.links[id] = null);
    }
    return this.links[id];
  }

  canReplace(item: Attachment): boolean {
    return item.hasAllowableActions(AllowableAction.CAN_SET_CONTENT_STREAM) || item.canEdit();
  }

  canAcl(item: Attachment): boolean {
    return item.hasAllowableActions(AllowableAction.CAN_APPLY_ACL);
  }

  /** Aggiorna il contenuto dell'allegato (nuova versione), come "aggiorna" del legacy. */
  replace(item: Attachment, event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files && input.files.length ? input.files[0] : null;
    input.value = '';
    if (!file) {
      return;
    }
    this.operationsService.updateDocument(file, { 'cmis:objectId': item.objectId, 'cmis:objectTypeId': item.objectTypeId })
      .subscribe(() => {
        this.translateService.get('message.document.upload.success', { value: file.name })
          .subscribe(label => this.apiMessageService.sendMessage(MessageType.SUCCESS, label));
        this.loadList();
      });
  }

  permissions(item: Attachment): void {
    this.modalService.show(DocumentPermissionsModalComponent,
      { initialState: { objectId: item.objectId, name: item.name }, class: 'modal-lg' });
  }

  sendToCandidates(item: Attachment): void {
    this.modalService.show(SendAttachmentModalComponent,
      { initialState: { callId: this.callId, objectId: item.objectId, name: item.name }, class: 'modal-dialog-centered' });
  }

  public onEdit(cmisObject: Document) {
    const initialState = {
      entity: cmisObject,
      typeId: cmisObject.objectTypeId,
      // tipologie senza file: nessun campo per caricarlo anche in modifica
      upload: !this.noFile
    };

    this.bsModalRef = this.modalService.show(ManageDocumentComponent, Object.assign({initialState}, { animated: true, class: 'modal-lg' }));
    this.bsModalRef.content.event.subscribe((document: Document) => {
      this.translateService.get('message.document.upload.success', {value: document.name}).subscribe((label) => {
        this.apiMessageService.sendMessage(MessageType.SUCCESS, label);
      });
      this.loadList();
    });

  }

  public buildFilterForm(): FormGroup {
    const controls: { [key: string]: FormControl } = {
      parentId: new FormControl(this.parentId),
      fetchObject: new FormControl(true),
      type:  new FormControl(this.queryName),
      loadAll: new FormControl(this.loadAll)
    };
    if (this.pageSize) {
      controls['size'] = new FormControl(this.pageSize);
    }
    if (this.filters) {
      ChildrenListComponent.FILTER_KEYS.forEach(key => controls[key] = new FormControl(this.filterValue(key)));
    }
    return new FormGroup(controls);
  }

  ngOnChanges(changes: SimpleChanges): void {
    // nuovi filtri: si aggiornano i valori della form, che ricarica l'elenco dalla prima pagina
    if (changes['filters'] && !changes['filters'].firstChange && this.filterForm) {
      const value: { [key: string]: any } = {};
      ChildrenListComponent.FILTER_KEYS.forEach(key => {
        if (!this.filterForm.contains(key)) {
          this.filterForm.addControl(key, new FormControl(null), { emitEvent: false });
        }
        value[key] = this.filterValue(key);
      });
      this.filterForm.patchValue(value);
    }
  }

  private filterValue(key: string): any {
    const value = this.filters ? this.filters[key] : null;
    return value === undefined || value === '' ? null : value;
  }

  getBlob(key: string, filename: string) {
    this.service.getBlob('/rest/content?nodeRef=' + key, filename);
  }

  protected isScrollTopOnPageChange(): boolean {
    return false;
  }

  private mime(item: Attachment): string {
    return String((item as any).contentStreamMimeType || '').toLowerCase();
  }

  private signed(item: Attachment): boolean {
    return /\.p7m$/i.test(String(item.name || '')) || this.mime(item).includes('pkcs7');
  }

  /** Icona del formato del file. */
  icon(item: Attachment): string {
    if (this.noFile) { return 'it-card'; }
    const mime = this.mime(item);
    if (this.signed(item)) { return 'it-file-signed'; }
    if (mime.includes('pdf')) { return 'it-file-pdf'; }
    if (mime.includes('word') || mime.includes('opendocument.text')) { return 'it-file-docx'; }
    if (mime.includes('sheet') || mime.includes('excel') || mime.includes('csv')) { return 'it-file-xlsx'; }
    if (mime.includes('zip') || mime.includes('compressed')) { return 'it-file-compressed'; }
    if (mime.startsWith('image/')) { return 'it-file-image'; }
    return 'it-file';
  }

  iconClass(item: Attachment): string {
    const icon = this.icon(item);
    return icon === 'it-file-pdf' || icon === 'it-file-signed' ? 'icon-pdf'
      : icon === 'it-file-docx' ? 'icon-doc' : icon === 'it-file-xlsx' ? 'icon-sheet' : 'icon-other';
  }

  /** Formato del file (estensione o tipo MIME). */
  format(item: Attachment): string {
    const name = String(item.name || '');
    const ext = name.includes('.') ? name.split('.').pop() : '';
    return (ext || this.mime(item).split('/').pop() || '').toUpperCase();
  }

  version(item: Attachment): string {
    const label = (item as any).versionLabel;
    return label && label !== '1.0' ? label : '';
  }

  /** Data presente e valida. */
  validDate(value: any): boolean {
    return !!value && !isNaN(new Date(value).getTime());
  }
}
