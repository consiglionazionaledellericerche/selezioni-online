import { Document } from '../../common/model/document.model';
import {Injectable} from '@angular/core';
import {HttpClient, HttpParams} from '@angular/common/http';
import {CommonService} from '../../common/controller/common.service';
import {ApiMessageService} from '../../core/api-message.service';
import {Router} from '@angular/router';
import {ConfigService} from '../../core/config.service';
import {MODULE_CONFIGURAZIONE} from '../../app-routing.module';
import { Attachment } from './attachment.model';
import { EMPTY, Observable, of } from 'rxjs';
import { expand, map, reduce, switchMap } from 'rxjs/operators';
import { Page } from '../../common/model/page.model';
import { TranslateService } from '@ngx-translate/core';

/** Atto concorsuale con il bando (cartella padre) a cui è allegato. */
export interface AttoConcorsuale {
  document: Attachment;
  callId?: string;
  callCode?: string;
  callName?: string;
}

/** Pagina di atti concorsuali (come Page, che però accetta solo oggetti CMIS). */
export interface AttiConcorsualiPage {
  items: AttoConcorsuale[];
  count: number;
  offset: number;
  page: number;
  hasMoreItems?: boolean;
}

@Injectable()
export class ChildrenService extends CommonService<Attachment> {

  /**
   * Documenti di tipo non registrato in ObjectType (es. D:jconon_attachment_pta:document): invece del Document generico
   * si usa Attachment, che legge anche protocollo e dati del PTA (codice, descrizione, periodo); prima andavano persi.
   */
  protected createInstance(cmisType: string, cmisBaseType: string): { new (): Attachment; } {
    const model = super.createInstance(cmisType, cmisBaseType) as any;
    return model === Document ? Attachment : model;
  }


  public static ROUTE = 'children';

  /** Elementi per richiesta quando si caricano tutte le pagine (massimo accettato dal backend). */
  public static readonly ALL_PAGE_SIZE = 100;

  public constructor(protected httpClient: HttpClient,
                     protected apiMessageService: ApiMessageService,
                     protected translateService: TranslateService,
                     protected router: Router,
                     protected configService: ConfigService) {
    super(httpClient, apiMessageService, translateService, router, configService);
  }

  public getModule(): string {
    return MODULE_CONFIGURAZIONE;
  }

  public getApiService(): string {
    return '';
  }

  public getRoute(): string {
    return ChildrenService.ROUTE;
  }

  public getPageOffset(): number {
    return 5;
  }


  /**
   * Senza contenitore (es. anteprima della domanda, che non esiste ancora) non c'è nulla da cercare:
   * elenco vuoto senza chiamare il backend, che richiede parentId.
   * Con il filtro "loadAll" restituisce in un'unica pagina tutti gli allegati (scorre le pagine del backend).
   */
  public getPageable(page: number, filters: any): Observable<Page<Attachment>> {
    if (!filters || !filters['parentId']) {
      return of(new Page<Attachment>([], 0, 0, page, false));
    }
    const { loadAll, ...rest } = filters;
    return loadAll ? this.getEverything(rest) : super.getPageable(page, rest);
  }

  /** Tutti gli allegati, 100 per volta: nessuna paginazione per chi deve vederli tutti. */
  private getEverything(filters: any): Observable<Page<Attachment>> {
    const size = ChildrenService.ALL_PAGE_SIZE;
    const fetch = (page: number) => super.getPageable(page, { ...filters, size });
    let next = 0;
    return fetch(next).pipe(
      // il totale arriva dal backend: si prosegue finché non sono state lette tutte le pagine
      expand((result: Page<Attachment>) => (++next) * size < (result.count || 0) ? fetch(next) : EMPTY),
      reduce((all: Attachment[], result: Page<Attachment>) => all.concat(result.items || []), [] as Attachment[]),
      map(items => new Page<Attachment>(items, items.length, items.length, 0, false))
    );
  }

  /**
   * Atti concorsuali di tutti i bandi (solo amministratori e gruppo CONCORSI): una pagina per volta,
   * con il bando di riferimento di ogni documento.
   */
  public attiConcorsuali(page: number, size: number, filters: { [key: string]: string } = {}): Observable<AttiConcorsualiPage> {
    let params = new HttpParams().set('page', page + '').set('size', size + '');
    Object.keys(filters).filter(key => !!filters[key]).forEach(key => params = params.set(key, filters[key]));
    return this.configService.getApiBase().pipe(
      switchMap(apiBase => this.httpClient.get<any>(apiBase + this.getRequestMapping() + '/atti-concorsuali', { params })),
      map(result => ({
        items: (result.items || []).map((item: any) => ({
          document: this._buildInstance(item),
          callId: item.callId,
          callCode: item.callCode,
          callName: item.callName
        })),
        count: result.count,
        offset: result.offset,
        page: result.page,
        hasMoreItems: result.hasMoreItems
      }))
    );
  }
}
