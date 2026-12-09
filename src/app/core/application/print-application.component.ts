import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { TranslateService } from '@ngx-translate/core';
import { Document } from '../../common/model/document.model';
import { ModalRef } from '../../shared/modal/modal.service';
import { ApiMessageService, MessageType } from '../api-message.service';
import { DocumentService } from '../document/document.service';
import { SearchService } from '../search/search.service';
import { ApplicationService } from './application.service';
import { Application } from './application.model';

@Component({
  standalone: false,
  selector: 'print-application',
  template: `
      <div class="modal-header border-bottom">
        <h2 class="modal-title h4 text-primary mb-0 d-flex align-items-center gap-2">
          <svg class="icon icon-primary" aria-hidden="true"><use href="/bootstrap-italia/dist/svg/sprites.svg#it-print"></use></svg>
          {{ 'application.print.application' | translate }}
        </h2>
        <button type="button" class="btn-close" [attr.aria-label]="'close' | translate" (click)="modalRef.hide()"></button>
      </div>
      <div class="modal-body print-body">
        <app-layout-wait [loaded]="loaded"></app-layout-wait>
        <ng-container *ngIf="loaded">
          <!-- ultima stampa: riquadro in evidenza con download -->
          <section *ngIf="lastPrint" class="print-card">
            <div class="print-card-head">
              <svg class="icon icon-lg print-pdf" aria-hidden="true"><use href="/bootstrap-italia/dist/svg/sprites.svg#it-file-pdf-ext"></use></svg>
              <div class="flex-grow-1 min-w-0">
                <div class="print-kicker">{{ 'application.print.last_title' | translate }}</div>
                <div class="print-title">
                  {{ 'document.history.version' | translate }} <span class="version-badge is-major">{{ lastPrint.versionLabel }}</span>
                </div>
                <div class="small text-secondary">{{ lastPrint.lastModificationDate | date:'dd/MM/yyyy HH:mm' }}</div>
              </div>
            </div>
            <button type="button" class="btn btn-primary w-100 mt-3" (click)="onDownload(lastPrint.objectId, lastPrint.name)">
              <svg class="icon icon-sm icon-white me-1" aria-hidden="true"><use href="/bootstrap-italia/dist/svg/sprites.svg#it-download"></use></svg>
              {{ 'application.print.download' | translate }}
            </button>
          </section>

          <!-- nessuna stampa ancora disponibile -->
          <section *ngIf="!lastPrint" class="print-empty">
            <svg class="icon icon-xl icon-secondary" aria-hidden="true"><use href="/bootstrap-italia/dist/svg/sprites.svg#it-file"></use></svg>
            <p class="mb-0">{{ 'application.print.none' | translate }}</p>
          </section>

          <!-- nuova stampa (domanda in bozza): spiegazione dell'invio per e-mail -->
          <section *ngIf="application.isProvvisoria()" class="print-new">
            <h3 class="print-section-title">{{ 'application.print.new_title' | translate }}</h3>
            <p class="small mb-2">{{ 'message.application.print.new' | translate }}</p>
            <button type="button" class="btn btn-outline-primary btn-sm" (click)="onPrint()">
              <svg class="icon icon-sm icon-primary me-1" aria-hidden="true"><use href="/bootstrap-italia/dist/svg/sprites.svg#it-plus-circle"></use></svg>
              {{ 'application.print.request' | translate }}
            </button>
          </section>

          <!-- versioni precedenti: già elencate, ognuna scaricabile -->
          <section *ngIf="lastPrint" class="mt-4">
            <h3 class="print-section-title">{{ 'document.history.title' | translate }}</h3>
            <app-layout-wait [loaded]="historyDocument"></app-layout-wait>
            <p *ngIf="historyDocument && !previous().length" class="small text-secondary mb-0">{{ 'application.print.no_previous' | translate }}</p>
            <ul *ngIf="previous().length" class="version-list">
              <li *ngFor="let version of previous()">
                <button type="button" class="version-row" (click)="onDownload(version.objectId, version.name)"
                        [attr.aria-label]="('document.history.download' | translate:{ value: version.versionLabel })">
                  <span class="version-badge" [class.is-major]="version.isMajorVersion">{{ version.versionLabel }}</span>
                  <span class="version-text">
                    <span class="version-date">{{ version.lastModificationDate | date:'dd/MM/yyyy HH:mm' }}</span>
                    <span class="version-size">{{ version.getFileSize() }}</span>
                  </span>
                  <svg class="icon icon-sm icon-primary flex-shrink-0" aria-hidden="true"><use href="/bootstrap-italia/dist/svg/sprites.svg#it-download"></use></svg>
                </button>
              </li>
            </ul>
          </section>
        </ng-container>
      </div>
  `,
  styles: [`
    .print-body { overflow: auto; }
    .print-card { padding: 1rem 1.1rem; border-radius: 8px; background: #f3f6f9; border: 1px solid #e3e8ee; }
    .print-card-head { display: flex; align-items: center; gap: 1rem; }
    .print-pdf { fill: #d1344c; flex: 0 0 auto; }
    .print-kicker, .print-section-title { font-size: .72rem; font-weight: 700; text-transform: uppercase; letter-spacing: .05em; color: #5d7083; }
    .print-section-title { margin: 0 0 .6rem; }
    .print-title { font-size: 1.15rem; font-weight: 700; color: #17324d; }
    .print-empty { display: flex; align-items: center; gap: 1rem; padding: 1rem; border: 1px dashed #c5d0db; border-radius: 8px; color: #5d7083; }
    .print-new { margin-top: 1.25rem; padding: .9rem 1.1rem; border-left: 4px solid var(--app-primary, #0066cc); background: #f7f9fb; border-radius: 0 6px 6px 0; }
    .version-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: .5rem; }
    .version-row { display: flex; align-items: center; gap: .9rem; width: 100%; padding: .55rem .8rem; text-align: left;
      background: #fff; border: 1px solid #d3dbe3; border-radius: 6px; cursor: pointer; }
    .version-row:hover, .version-row:focus-visible { border-color: var(--app-primary, #0066cc); background: #f2f6fa; }
    .version-badge { display: inline-block; min-width: 2.6rem; padding: .1rem .45rem; border-radius: 4px; text-align: center;
      font-weight: 700; font-size: .9rem; background: #5d7083; color: #fff; }
    .version-badge.is-major { background: var(--app-primary, #0066cc); }
    .version-text { flex: 1 1 auto; display: flex; flex-direction: column; line-height: 1.3; min-width: 0; }
    .version-date { font-weight: 600; color: #17324d; }
    .version-size { font-size: .8rem; color: #5d7083; }
  `]
})
export class PrintApplicationComponent implements OnInit{
  public application: Application;
  public lastPrint: Document;
  public historyDocument: Document[];
  public loaded = false;

  constructor(
    public modalRef: ModalRef,
    protected router: Router,
    protected route: ActivatedRoute,
    public searchService: SearchService,
    public documentService: DocumentService,
    public applicationService: ApplicationService,
    public translateService: TranslateService,
    public apiMessageService: ApiMessageService
  ) {

  }
  ngOnInit(): void {
    this.searchService.execute('select cmis:name, cmis:objectTypeId, cmis:baseTypeId, cmis:objectId, cmis:lastModificationDate, cmis:versionLabel ' +
      'from jconon_attachment:application where IN_FOLDER (\''+ this.application.objectId + '\')').subscribe((result) => {
        if (result.length === 1) {
          this.lastPrint = result[0] as Document;
          // versioni precedenti caricate subito: la finestra mostra tutto senza passare da "Storico"
          this.documentService.history(this.lastPrint.objectId).subscribe((res: Document[]) => this.historyDocument = res || [],
            () => this.historyDocument = []);
        }
        this.loaded = true;
    }, () => this.loaded = true);
  }

  /** Versioni precedenti all'ultima stampa (già mostrata nel riquadro in alto). */
  previous(): Document[] {
    return (this.historyDocument || []).filter((version: any) => !this.lastPrint || version.versionLabel !== (this.lastPrint as any).versionLabel);
  }

  onDownload(objectId: string, name: string) {
    this.documentService.getDocument(objectId, name).subscribe(res => {
      if (res && res.status && res.status === 401) {
          this.router.navigateByUrl('auth/signin', { state: { redirect: this.route.snapshot['_routerState'].url } });
      }
    });
  }

  onPrint() {
    this.modalRef.hide();
    this.applicationService.printApplication(this.application.objectId).subscribe(res => {
      this.translateService.get('message.application.print.new').subscribe((label) => {
        this.apiMessageService.sendMessage(MessageType.SUCCESS, label);
      });
    });
  }


}
