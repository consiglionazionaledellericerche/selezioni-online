import {Injectable, Injector} from '@angular/core';
import {HttpClient, HttpContext, HttpErrorResponse, HttpEvent, HttpHandler, HttpInterceptor, HttpRequest, HttpResponse} from '@angular/common/http';
import {Router} from '@angular/router';
import {Observable} from 'rxjs';
import {tap} from 'rxjs/operators';
import {environment} from '../../../environments/environment';
import {ConfigService} from '../config.service';
import {BACKEND_PING, BackendStatusService, SERVIZIO_NON_DISPONIBILE} from './backend-status.service';

/**
 * Se una chiamata al backend fallisce perché il servizio non risponde, apre la pagina di cortesia invece di
 * lasciare una pagina vuota con messaggi di errore (come in ACE).
 * Uno status 0 può venire anche da una singola richiesta rifiutata (CORS, firewall): prima di aprire la pagina
 * si verifica con una chiamata leggera che il backend sia davvero irraggiungibile.
 */
@Injectable()
export class BackendStatusInterceptor implements HttpInterceptor {

  private checking = false;

  constructor(private injector: Injector) {}

  intercept(request: HttpRequest<any>, next: HttpHandler): Observable<HttpEvent<any>> {
    if (!this.isBackendRequest(request) || request.context.get(BACKEND_PING)) {
      return next.handle(request);
    }
    const status = this.injector.get(BackendStatusService);
    return next.handle(request).pipe(tap({
      next: event => {
        if (event instanceof HttpResponse && status.unavailable()) {
          status.markAvailable();
        }
      },
      error: (error: unknown) => {
        if (error instanceof HttpErrorResponse && BackendStatusService.isDown(error)) {
          this.confirmDown(status);
        }
      }
    }));
  }

  /** Verifica con una chiamata leggera; se anche questa fallisce apre la pagina di cortesia. */
  private confirmDown(status: BackendStatusService): void {
    if (this.checking || status.unavailable()) {
      return;
    }
    this.checking = true;
    const router = this.injector.get(Router);
    const http = this.injector.get(HttpClient);
    const context = new HttpContext().set(BACKEND_PING, true);
    http.get(environment.apiUrl + ConfigService.API_BASE + ConfigService.URL_CACHE, {context}).subscribe({
      next: () => this.checking = false,
      error: (ping: HttpErrorResponse) => {
        this.checking = false;
        if (BackendStatusService.isDown(ping)) {
          const current = router.url;
          status.markUnavailable(current && current !== '/' ? current : window.location.pathname + window.location.search);
          if (current.indexOf(SERVIZIO_NON_DISPONIBILE) === -1) {
            router.navigate(['/' + SERVIZIO_NON_DISPONIBILE]);
          }
        }
      }
    });
  }

  private isBackendRequest(request: HttpRequest<any>): boolean {
    const base = (environment.apiUrl || '').replace(/\/+$/, '');
    return !!base && request.url.startsWith(base);
  }
}
