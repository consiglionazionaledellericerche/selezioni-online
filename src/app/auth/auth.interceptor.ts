import {throwError as observableThrowError,  Observable, EMPTY } from 'rxjs';
import {switchMap, take, catchError} from 'rxjs/operators';
import { Injectable, Injector } from '@angular/core';
import { AuthService } from './auth.service';
import { HttpErrorResponse, HttpEvent, HttpHandler, HttpInterceptor, HttpRequest} from '@angular/common/http';
import { ApiMessageService, MessageType } from '../core/api-message.service';
import { ConfigService} from '../core/config.service';
import { Router } from '@angular/router';


@Injectable()
export class AuthInterceptor implements HttpInterceptor {
  /** Ultimo avviso di sessione scaduta: entro questo intervallo non se ne mostrano altri. */
  private static lastExpired = 0;
  private static readonly EXPIRED_WINDOW = 10000;

  constructor(private router: Router,
              private inj: Injector,
              private apiMessageService: ApiMessageService) {}

  intercept(req: HttpRequest<any>, next: HttpHandler): Observable<HttpEvent<any>> {

    // Le richieste di config non devono essere intercettate
    if (req.url.indexOf(ConfigService.CONFIG_URL) >= 0) {
      return next.handle(req);
    }

    // Le richieste di token / refresh token non devono essere intercettate
    if (req.url.indexOf(ConfigService.URL_OAUTH_LOGIN) >= 0 ||
        req.url.indexOf(ConfigService.URL_VALIDATE_TICKET) >= 0) {
      return next.handle(req);
    }

    const authService = this.inj.get(AuthService);

    if (!authService.isAuthenticated()) {
      return next.handle(req);
    }

    return authService.getRefreshedToken().pipe(
      take(1),
      switchMap( (token) => {
        if (token) {
          const copiedReq = req.clone({
            headers: req.headers
              .set('X-alfresco-ticket', token.ticket)
          });
          return next.handle(copiedReq).pipe(
            catchError(error => this.unauthorized(error, authService)));
        }
        this.expired(authService);
        return next.handle(req);
      }));
  }

  /**
   * Risposta "Unauthorized" (401, oppure 500 con CmisUnauthorizedException come restituisce il backend): se il ticket
   * non è più valido la sessione è scaduta e si torna alla pagina di accesso senza mostrare gli errori delle singole
   * richieste; con il ticket valido è un permesso mancante e l'errore prosegue come prima.
   */
  private unauthorized(error: any, authService: AuthService): Observable<HttpEvent<any>> {
    if (!AuthInterceptor.isUnauthorized(error)) {
      return observableThrowError(error);
    }
    return authService.checkSession().pipe(
      switchMap(valid => {
        if (valid) {
          return observableThrowError(error);
        }
        this.expired(authService);
        return EMPTY;
      }));
  }

  private static isUnauthorized(error: any): boolean {
    if (!(error instanceof HttpErrorResponse)) {
      return false;
    }
    if (error.status === 401) {
      return true;
    }
    const body: any = error.error;
    const exception = body && typeof body === 'object' ? String(body.exception || '') : '';
    return error.status >= 400 && exception.endsWith('CmisUnauthorizedException');
  }

  /**
   * Le richieste partite insieme (es. pagina con più chiamate) scadono tutte: un solo avviso e un solo rinvio alla
   * pagina di accesso (che dopo l'accesso riporta alla pagina corrente), e l'intestazione non mostra più l'utente.
   */
  private expired(authService: AuthService): void {
    if (Date.now() - AuthInterceptor.lastExpired <= AuthInterceptor.EXPIRED_WINDOW) {
      return;
    }
    AuthInterceptor.lastExpired = Date.now();
    const redirect = this.router.url;
    authService.expireSession();
    this.router.navigate(['auth/signin'], redirect && !redirect.startsWith('/auth') ? { state: { redirect } } : {});
    this.apiMessageService.sendMessage(MessageType.WARNING, 'Sessione scaduta.');
  }
}
