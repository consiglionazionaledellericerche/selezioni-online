import { ChangeDetectionStrategy, ChangeDetectorRef, Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { HttpClient, HttpResponse } from '@angular/common/http';
import { TranslateModule } from '@ngx-translate/core';
import { finalize, switchMap } from 'rxjs/operators';
import { saveAs } from 'file-saver';
import { ConfigService } from '../config.service';

/** Bando collegato a un PTA, come lo restituisce /v1/library/pta/calls?id=… */
interface PtaCall {
  objectId: string;
  objectTypeId: string;
  codice: string;
  descrizione: string;
  numeroPosti: number;
  sede: string;
  pubblicato: boolean;
  dataInizio: string;
  dataFine: string;
}

/**
 * Bandi collegati a un PTA (aspect P:jconon_attachment_pta:aspect del bando): elenco a richiesta sotto il documento
 * del PTA ed estrazione Excel dei soli bandi di quel PTA.
 */
@Component({
  selector: 'app-pta-calls',
  standalone: true,
  imports: [CommonModule, RouterModule, TranslateModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="pta-calls">
      <div class="d-flex flex-wrap align-items-center gap-3">
        <button type="button" class="btn btn-link btn-sm p-0" [attr.aria-expanded]="open" (click)="toggle()">
          <svg class="icon icon-xs icon-primary me-1" aria-hidden="true">
            <use [attr.href]="'/bootstrap-italia/dist/svg/sprites.svg#' + (open ? 'it-collapse' : 'it-expand')"></use>
          </svg>
          {{ 'library.pta.calls.show' | translate }}<ng-container *ngIf="calls"> ({{ calls.length }})</ng-container>
        </button>
        <button type="button" class="btn btn-link btn-sm p-0" [disabled]="exporting" (click)="exportXls()">
          <span *ngIf="exporting" class="spinner-border spinner-border-sm me-1" aria-hidden="true"></span>
          <svg *ngIf="!exporting" class="icon icon-xs icon-primary me-1" aria-hidden="true"><use href="/bootstrap-italia/dist/svg/sprites.svg#it-file-xlsx"></use></svg>
          {{ 'library.pta.calls.export' | translate }}
        </button>
      </div>
      <div *ngIf="open" class="pta-calls-body">
        <div *ngIf="loading" class="small text-secondary py-2">
          <span class="spinner-border spinner-border-sm me-1" aria-hidden="true"></span>{{ 'library.pta.calls.loading' | translate }}
        </div>
        <p *ngIf="!loading && calls && !calls.length" class="small text-secondary mb-0 py-2">{{ 'library.pta.calls.none' | translate }}</p>
        <ul *ngIf="!loading && calls?.length" class="pta-calls-list">
          <li *ngFor="let call of calls">
            <a [routerLink]="['/call-detail']" [queryParams]="{ callCode: call.codice }" class="fw-semibold">{{ call.codice }}</a>
            <span class="badge ms-2" [class.bg-success]="call.pubblicato" [class.bg-secondary]="!call.pubblicato">
              {{ (call.pubblicato ? 'call_manage.published' : 'call_manage.not_published') | translate }}
            </span>
            <div class="small text-secondary">
              {{ call.objectTypeId | translate }}
              <ng-container *ngIf="call.numeroPosti"> · {{ 'library.pta.calls.posti' | translate:{ value: call.numeroPosti } }}</ng-container>
              <ng-container *ngIf="call.sede"> · {{ call.sede }}</ng-container>
              <ng-container *ngIf="call.dataInizio || call.dataFine">
                · {{ call.dataInizio | date:'dd/MM/yyyy' }} – {{ call.dataFine | date:'dd/MM/yyyy HH:mm' }}
              </ng-container>
            </div>
          </li>
        </ul>
      </div>
    </div>
  `,
  styles: [`
    .pta-calls { margin-top: .4rem; font-size: .9rem; }
    .pta-calls-body { margin-top: .4rem; padding: .5rem .9rem; background: #f3f6f9; border: 1px solid #e3e8ee; border-radius: 6px; }
    .pta-calls-list { list-style: none; margin: 0; padding: 0; }
    .pta-calls-list li { padding: .4rem 0; border-bottom: 1px solid #e3e8ee; }
    .pta-calls-list li:last-child { border-bottom: 0; }
  `]
})
export class PtaCallsComponent {
  @Input() ptaId: string;
  public open = false;
  public loading = false;
  public exporting = false;
  public calls: PtaCall[];

  constructor(private httpClient: HttpClient, private configService: ConfigService, private changeDetector: ChangeDetectorRef) {}

  toggle(): void {
    this.open = !this.open;
    if (this.open && !this.calls) {
      this.loading = true;
      this.configService.getApiBase().pipe(
        switchMap(apiBase => this.httpClient.get<PtaCall[]>(apiBase + '/v1/library/pta/calls', { params: { id: this.ptaId } })),
        finalize(() => { this.loading = false; this.changeDetector.markForCheck(); })
      ).subscribe(calls => this.calls = calls || [], () => this.calls = []);
    }
  }

  exportXls(): void {
    this.exporting = true;
    this.configService.getApiBase().pipe(
      switchMap(apiBase => this.httpClient.get(apiBase + '/v1/library/pta/calls.xls',
        { params: { id: this.ptaId }, responseType: 'blob', observe: 'response' })),
      finalize(() => { this.exporting = false; this.changeDetector.markForCheck(); })
    ).subscribe((response: HttpResponse<Blob>) => {
      const disposition = response.headers.get('Content-Disposition') || '';
      const match = /filename\*=UTF-8''([^;]+)|filename="?([^";]+)"?/i.exec(disposition);
      saveAs(response.body, match ? decodeURIComponent(match[1] || match[2]) : 'bandi-pta.xls');
    });
  }
}
