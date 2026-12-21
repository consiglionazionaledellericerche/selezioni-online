import { Injectable } from '@angular/core';
import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError, switchMap } from 'rxjs/operators';
import { ConfigService } from '../config.service';
import { ApiMessageService, MessageType } from '../api-message.service';

export interface CallTemplate {
  id: string;
  type: string;
  title: string;
  description?: string;
  lastModificationDate?: string;
  /** Gruppi che vedono il modello (solo nel dettaglio, per chi gestisce i modelli). */
  groups?: string[];
}

export interface CallTemplateRequest {
  /** Codice del bando da spostare tra i modelli. */
  codice?: string;
  /** Tipologia del modello creato da zero. */
  type?: string;
  title: string;
  description?: string;
  groups: string[];
}

/**
 * Modelli di bando (cartella call-templates del Data Dictionary): l'elenco filtrato per tipologia
 * serve alla creazione di un nuovo bando, il resto alla pagina di amministrazione (gruppo CONCORSI).
 */
@Injectable({ providedIn: 'root' })
export class CallTemplateService {

  public static URL = '/v1/call-templates';

  constructor(private httpClient: HttpClient,
              private configService: ConfigService,
              private apiMessageService: ApiMessageService) {}

  list(type?: string, silent = false): Observable<CallTemplate[]> {
    const params = type ? new HttpParams().set('type', type) : undefined;
    return this.request(apiBase => this.httpClient.get<CallTemplate[]>(apiBase + CallTemplateService.URL, {params}), silent);
  }

  detail(id: string): Observable<CallTemplate> {
    return this.request(apiBase => this.httpClient.get<CallTemplate>(apiBase + this.path(id)));
  }

  fromCall(body: CallTemplateRequest): Observable<CallTemplate> {
    return this.request(apiBase => this.httpClient.post<CallTemplate>(apiBase + CallTemplateService.URL, body));
  }

  create(body: CallTemplateRequest): Observable<CallTemplate> {
    return this.request(apiBase => this.httpClient.post<CallTemplate>(apiBase + CallTemplateService.URL + '/new', body));
  }

  update(id: string, body: CallTemplateRequest): Observable<CallTemplate> {
    return this.request(apiBase => this.httpClient.put<CallTemplate>(apiBase + this.path(id), body));
  }

  delete(id: string): Observable<void> {
    return this.request(apiBase => this.httpClient.delete<void>(apiBase + this.path(id)));
  }

  private path(id: string): string {
    return CallTemplateService.URL + '/' + encodeURIComponent(id);
  }

  private request<T>(call: (apiBase: string) => Observable<T>, silent = false): Observable<T> {
    return this.configService.getApiBase().pipe(
      switchMap(apiBase => call(apiBase)),
      catchError((error: HttpErrorResponse) => {
        if (!silent) {
          const message = error.status === 403 ? 'admin.error.forbidden'
            : (error.error && error.error.message) || 'admin.error.generic';
          this.apiMessageService.sendMessage(MessageType.ERROR, message);
        }
        return throwError(() => error);
      })
    );
  }
}
