import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { TranslateService } from '@ngx-translate/core';
import { Observable, forkJoin, of } from 'rxjs';
import { CustomTranslationCompiler } from '../../common/helpers/translation-compiler';
import { catchError, concatMap, map, shareReplay, switchMap } from 'rxjs/operators';
import { ConfigService } from '../config.service';
import { CacheService } from '../cache.service';
import { CallService } from './call.service';

/**
 * Etichette delle pagine del bando e della domanda, applicate in sequenza come nel legacy:
 * 1. etichette remote della pagina (/rest/i18n?method=GET&uri={pagina}&lang={lingua}&v={versione});
 * 2. sovrascritte da quelle locali dell'applicazione (assets/i18n);
 * 3. sovrascritte da quelle personalizzate del bando (/rest/manage-call/load-labels).
 * La base resta quella caricata dall'applicazione (design-angular-kit ed etichette generali).
 */
@Injectable({ providedIn: 'root' })
export class CallLabelsService {
  private static readonly LANG = 'it';
  /** Etichette remote per pagina e lingua: una sola richiesta per sessione. */
  private readonly pageLabels = new Map<string, Observable<any>>();

  constructor(private httpClient: HttpClient,
              private configService: ConfigService,
              private cacheService: CacheService,
              private callService: CallService,
              private translateService: TranslateService) {}

  /** Applica le etichette della pagina (es. manage-application, manage-call) e quelle del bando. */
  apply(page: string, callId: string): void {
    const lang = CallLabelsService.LANG;
    this.translateService.reloadLang(lang).pipe(
      concatMap(base => this.remote(page, lang).pipe(map(remote => ({ base, remote })))),
      concatMap(ctx => this.local(lang).pipe(map(local => ({ ...ctx, local })))),
      concatMap(ctx => (callId ? this.callService.loadLabels(callId).pipe(catchError(() => of(null))) : of(null))
        .pipe(map(labels => ({ ...ctx, labels }))))
    ).subscribe(({ base, remote, local, labels }) => {
      const merged = CallLabelsService.deepMerge({}, (base || {}) as Record<string, any>);
      CallLabelsService.deepMerge(merged, CallLabelsService.nest(remote));
      CallLabelsService.deepMerge(merged, local);
      if (labels) {
        CallLabelsService.deepMerge(merged, CallLabelsService.nest(labels));
      }
      this.translateService.setTranslation(lang, new CustomTranslationCompiler().compileTranslations(merged, lang), false);
    });
  }

  /** Etichette locali dell'applicazione (assets/i18n). */
  private local(lang: string): Observable<any> {
    return this.httpClient.get<any>(`/assets/i18n/${lang}.json`).pipe(catchError(() => of({})));
  }

  /**
   * Da chiavi con i punti ("label.jconon_call.sede") a oggetti annidati. Quando una chiave è anche prefisso di altre
   * ("P:x" e "P:x.title") prevale l'etichetta: le chiavi più lunghe restano piatte accanto ad essa ("P:x.title"),
   * che ngx-translate risolve comunque (getValue prova anche le chiavi con il punto).
   */
  private static nest(flat: Record<string, any>): Record<string, any> {
    const result: Record<string, any> = {};
    Object.keys(flat || {}).sort((a, b) => a.split('.').length - b.split('.').length).forEach(key => {
      const parts = key.split('.');
      let node = result;
      for (let i = 0; i < parts.length - 1; i++) {
        const part = parts[i];
        if (node[part] !== undefined && !CallLabelsService.isDict(node[part])) {
          node[parts.slice(i).join('.')] = flat[key];
          return;
        }
        node = node[part] = node[part] || {};
      }
      CallLabelsService.deepMerge(node, { [parts[parts.length - 1]]: flat[key] });
    });
    return result;
  }

  private static isDict(value: any): boolean {
    return !!value && typeof value === 'object' && !Array.isArray(value);
  }

  /** Foglie di un gruppo di etichette come chiavi piatte ("a.b.c"). */
  private static flatten(value: Record<string, any>, prefix: string, out: Record<string, any> = {}): Record<string, any> {
    Object.keys(value).forEach(key => {
      if (CallLabelsService.isDict(value[key])) {
        CallLabelsService.flatten(value[key], prefix + key + '.', out);
      } else {
        out[prefix + key] = value[key];
      }
    });
    return out;
  }

  private remote(page: string, lang: string): Observable<any> {
    const key = page + '|' + lang;
    if (!this.pageLabels.has(key)) {
      const request = forkJoin([
        this.configService.getGateway(),
        this.cacheService.cache().pipe(map(cache => cache && cache.version), catchError(() => of(null)))
      ]).pipe(
        switchMap(([gateway, version]) => {
          let params = new HttpParams().set('method', 'GET').set('uri', page).set('lang', lang);
          if (version) {
            params = params.set('v', version);
          }
          return this.httpClient.get<any>(gateway + '/rest/i18n', { params });
        }),
        map(labels => {
          // "locale" non è un'etichetta
          const result = { ...(labels || {}) };
          delete result['locale'];
          return result;
        }),
        catchError(() => of({})),
        shareReplay(1)
      );
      this.pageLabels.set(key, request);
      return request;
    }
    return this.pageLabels.get(key);
  }

  /**
   * Unione delle etichette: la sorgente prevale. Un'etichetta e un gruppo con lo stesso nome convivono: l'etichetta
   * resta sulla chiave e il gruppo diventa chiavi piatte accanto ad essa (es. "P:x" e "P:x.title"), così un testo
   * non diventa mai "[object Object]".
   */
  private static deepMerge(target: Record<string, any>, source: Record<string, any>): Record<string, any> {
    Object.keys(source || {}).forEach(key => {
      const value = source[key];
      const current = target[key];
      if (CallLabelsService.isDict(value)) {
        if (CallLabelsService.isDict(current)) {
          CallLabelsService.deepMerge(current, value);
        } else if (current !== undefined && current !== null) {
          Object.assign(target, CallLabelsService.flatten(value, key + '.'));
        } else {
          target[key] = CallLabelsService.deepMerge({}, value);
        }
      } else {
        if (CallLabelsService.isDict(current)) {
          Object.assign(target, CallLabelsService.flatten(current, key + '.'));
        }
        target[key] = value;
      }
    });
    return target;
  }
}
