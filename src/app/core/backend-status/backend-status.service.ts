import {Injectable, signal} from '@angular/core';
import {HttpContextToken, HttpErrorResponse} from '@angular/common/http';

/** Richieste di verifica fatte dall'interceptor e dalla pagina di cortesia: non devono riattivare il reindirizzamento. */
export const BACKEND_PING = new HttpContextToken<boolean>(() => false);

/** Percorso della pagina di cortesia. */
export const SERVIZIO_NON_DISPONIBILE = 'servizio-non-disponibile';

/**
 * Stato del backend (cool-jconon), come in ACE.
 * Volutamente senza dipendenze (né HttpClient né Router) per poter essere usato dagli interceptor HTTP
 * senza dipendenze circolari.
 */
@Injectable({providedIn: 'root'})
export class BackendStatusService {

  /** true quando il backend non risponde */
  readonly unavailable = signal(false);

  /** pagina da riaprire quando il servizio torna disponibile */
  returnUrl = '/';

  /**
   * Errori che indicano un backend non raggiungibile: rete o proxy giù (status 0) e 502/503/504 dal proxy.
   * 401/403/404/400 e gli altri 500 non lo sono: il backend ha risposto.
   */
  static isDown(error: HttpErrorResponse): boolean {
    return !!error && (error.status === 0 || error.status === 502 || error.status === 503 || error.status === 504);
  }

  markUnavailable(returnUrl?: string): void {
    if (returnUrl && returnUrl.indexOf(SERVIZIO_NON_DISPONIBILE) === -1 && returnUrl.indexOf('auth/signin') === -1) {
      this.returnUrl = returnUrl;
    }
    this.unavailable.set(true);
  }

  markAvailable(): void {
    this.unavailable.set(false);
  }
}
