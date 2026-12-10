
import {of as observableOf, throwError as observableThrowError, Subject, Observable, pipe} from 'rxjs';

import { catchError, map, switchMap, shareReplay } from 'rxjs/operators';
import { Router } from '@angular/router';
import { Token } from './model/token.model';
import { User } from './model/user.model';
import { Authority } from './model/authority.model';

import { HttpClient, HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import {ApiMessageService, MessageType} from '../core/api-message.service';
import {Injectable} from '@angular/core';
import {ConfigService} from '../core/config.service';
import { MenuService } from '../core/header/menu.service';

@Injectable()
export class AuthService {

  static tokenHeaders = new HttpHeaders()
    .set('Content-Type', 'application/x-www-form-urlencoded');

  // Emesso quando l'utente effettua login
  public userActivated = new Subject<User>();
  public userModified = new Subject<User>();


  /**
   * Il token (con il ticket di sessione) sta in sessionStorage e non in localStorage: sparisce alla chiusura del
   * browser. Le altre schede dello stesso browser lo ricevono con un BroadcastChannel, così aprire un link in una
   * nuova scheda non chiede di rientrare.
   */
  private static readonly TOKEN_KEY = 'token';
  private static readonly CHANNEL = 'selezioni-online-auth';
  private static readonly RESTORE_TIMEOUT = 300;

  // Stored Token
  private token: Token;
  private readonly channel: BroadcastChannel | null =
    typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(AuthService.CHANNEL) : null;
  private tokenReceived: (() => void) | null = null;

  constructor(private router: Router,
              private httpClient: HttpClient,
              private menuService: MenuService,
              private apiMessageService: ApiMessageService,
              private configService: ConfigService) {
    AuthService.migrateLegacyToken();
    if (this.channel) {
      this.channel.onmessage = (event: MessageEvent) => this.onChannelMessage(event.data);
    }
  }

  /** Token salvato dalle versioni precedenti in localStorage: passa in sessionStorage e viene tolto da lì. */
  private static migrateLegacyToken(): void {
    try {
      const legacy = localStorage.getItem(AuthService.TOKEN_KEY);
      if (legacy) {
        if (!sessionStorage.getItem(AuthService.TOKEN_KEY)) {
          sessionStorage.setItem(AuthService.TOKEN_KEY, legacy);
        }
        localStorage.removeItem(AuthService.TOKEN_KEY);
      }
    } catch (e) {
      // storage non disponibile (navigazione privata con restrizioni): si resta col token in memoria
    }
  }

  private onChannelMessage(data: any): void {
    switch (data?.type) {
      case 'request':
        // un'altra scheda appena aperta chiede il token
        if (this.getToken()) {
          this.channel.postMessage({type: 'token', token: this.token});
        }
        break;
      case 'token':
        if (!this.getToken() && data.token) {
          this.storeToken(data.token);
          if (this.tokenReceived) {
            this.tokenReceived();
          }
        }
        break;
      case 'logout':
        this.storeToken(null);
        break;
    }
  }

  /**
   * All'avvio dell'applicazione: se questa scheda non ha il token lo chiede alle altre schede aperte e aspetta
   * la risposta per poco tempo, prima che le guardie decidano se mandare alla pagina di accesso.
   */
  public restoreSession(): Promise<void> {
    if (this.getToken() || !this.channel) {
      return Promise.resolve();
    }
    return new Promise<void>(resolve => {
      const done = () => {
        this.tokenReceived = null;
        clearTimeout(timer);
        resolve();
      };
      const timer = setTimeout(done, AuthService.RESTORE_TIMEOUT);
      this.tokenReceived = done;
      this.channel.postMessage({type: 'request'});
    });
  }

  private storeToken(token: Token) {
    this.token = token;
    try {
      if (this.token == null) {
        sessionStorage.removeItem(AuthService.TOKEN_KEY);
      } else {
        sessionStorage.setItem(AuthService.TOKEN_KEY, JSON.stringify(this.token));
      }
    } catch (e) {
      // storage non disponibile: il token resta in memoria
    }
  }

  private setToken(token: Token) {
    const wasLogged = !!this.token;
    this.storeToken(token);
    if (this.channel) {
      if (token) {
        this.channel.postMessage({type: 'token', token});
      } else if (wasLogged) {
        // uscita o sessione scaduta: anche le altre schede dimenticano il token
        this.channel.postMessage({type: 'logout'});
      }
    }
  }

  public updateUserOnToken(user: User): void {
    var token = this.getToken();
    token.user = user;
    this.setToken(token);
    this.userModified.next(user);
  }
  /**
   * Il token.
   * @returns {Token}
   */
  public getToken(): Token {
    if (this.token) {
      return this.token;
    }
    try {
      this.token = JSON.parse(sessionStorage.getItem(AuthService.TOKEN_KEY));
    } catch (e) {
      this.token = null;
    }
    if (this.token) {
      return this.token;
    }
    return null;
  }
  

  /**
   * Login.
   * In caso positivo ritorna il token, altrimenti l'errore.
   * @param username
   * @param password
   */
   /**
    * Accesso SSO: il backend (SSOSecurityController, adapter Keycloak) valida il token OIDC inviato come
    * "Authorization: Bearer" e restituisce ticket, utente e scadenza.
    */
   public signinUserSSO(access_token: string): Observable<any> {
    return this.configService.getGateway().pipe(switchMap((gateway) => {
      return this.httpClient.get<Token>(gateway + ConfigService.URL_SSO_LOGIN,
        {headers: new HttpHeaders({ 'Authorization': 'Bearer ' + access_token, 'Accept': 'application/json' })}).pipe(
        map(
          (token) => {
            token.valid_until = token.valid_until || (new Date().getTime() + ((token.expires_in || 3600) * 1000));
            this.setToken(token);
            this.userActivated.next(this.token.user); // ex. per notifica all'headerComponent.
            return this.getToken();
          }),
        catchError(
          (error: HttpErrorResponse) => {
            this.apiMessageService.sendMessage(MessageType.ERROR, 'signin.unauthorized');
            return observableThrowError(error);
          }));
    }));
  }

  /**
   * Accesso con un ticket già ottenuto dal backend (ritorno dall'Identity Provider SPID, /spid/send-response):
   * il backend lo verifica e restituisce ticket, utente e scadenza come il login.
   */
  public signinWithTicket(ticket: string): Observable<any> {
    return this.configService.getApiBase().pipe(switchMap((apiBase) => {
      return this.httpClient.post<Token>(apiBase + '/security/ticket', 'ticket=' + encodeURIComponent(ticket),
        {headers: AuthService.tokenHeaders.set('X-alfresco-ticket', ticket)}).pipe(
        map((token) => {
          token.valid_until = token.valid_until || (new Date().getTime() + ((token.expires_in || 3600) * 1000));
          this.setToken(token);
          this.userActivated.next(this.token.user);
          return this.getToken();
        }),
        catchError((error: HttpErrorResponse) => {
          this.apiMessageService.sendMessage(MessageType.ERROR, 'signin.unauthorized');
          return observableThrowError(error);
        }));
    }));
  }

  /**
   * Login.
   * In caso positivo ritorna il token, altrimenti l'errore.
   * @param username
   * @param password
   */
  public signinUser(username: string, password: string): Observable<any> {
    const post = 'grant_type=password&scope=webclient&username=' + username + '&password=' + password;
    return this.configService.getApiBase().pipe(switchMap((apiBase) => {
      return this.httpClient.post<Token>(apiBase + ConfigService.URL_OAUTH_LOGIN, post,
        {headers: AuthService.tokenHeaders}).pipe(
        map(
          (token) => {
            token.valid_until = new Date().getTime() + (token.expires_in * 1000);
            this.setToken(token);
            this.userActivated.next(this.token.user); // ex. per notifica all'headerComponent.
            return this.getToken();
          }),
        catchError(
          (error: HttpErrorResponse) => {
            this.apiMessageService.sendMessage(MessageType.ERROR, 'signin.unauthorized');
            return observableThrowError(error);
          }));
    }));
  }

  public logoutUser(): Observable<any> {
    return this.configService.getApiBase().pipe(switchMap((apiBase) => {
      return this.httpClient.post<Token>(apiBase + ConfigService.URL_OAUTH_LOGOUT,
        {headers: AuthService.tokenHeaders}).pipe(
        map(
          (result) => {
            return result;
          }),
        catchError(
          (error: HttpErrorResponse) => {
            this.apiMessageService.sendMessage(MessageType.ERROR, error.error.error_description);
            return observableThrowError(error);
          }));
    }));

  }

  private refreshToken(): Observable<Token> {
    console.info('verifico la validita del ticket');
    const currentToken = this.getToken();
    const post = 'ticket=' + currentToken.ticket;
    return this.configService.getApiBase().pipe(switchMap((apiBase) => {
      return this.httpClient.post<Token>(apiBase + ConfigService.URL_VALIDATE_TICKET, post,
        {headers: AuthService.tokenHeaders}).pipe(
        map(
          (resp: any) => {
            if(resp.isValid) {
              currentToken.valid_until = new Date().getTime() + (currentToken.expires_in * 1000);
              this.setToken(currentToken);
              return currentToken;
            } else {
              this.setToken(null);
              return null;
            }
          }));
    }));
  }
  /** Verifica del ticket in corso: le richieste fallite insieme ne fanno una sola. */
  private sessionCheck: Observable<boolean>;

  /**
   * Il ticket è ancora valido sul server? Serve quando una richiesta risponde "Unauthorized": può essere la sessione
   * scaduta (ticket non più valido) oppure un oggetto per cui l'utente non ha i permessi (ticket valido).
   */
  public checkSession(): Observable<boolean> {
    if (!this.getToken()) {
      return observableOf(false);
    }
    if (!this.sessionCheck) {
      this.sessionCheck = this.refreshToken().pipe(
        map(token => !!token),
        catchError(() => observableOf(true)),
        shareReplay(1)
      );
      setTimeout(() => this.sessionCheck = null, 5000);
    }
    return this.sessionCheck;
  }

  /** Sessione scaduta: niente più token né utente nell'intestazione (senza chiamare il logout sul server). */
  public expireSession(): void {
    this.setToken(null);
    this.menuService.destroyNavbar();
    this.userActivated.next(null);
  }

  /**
   * Logout.
   */
  public logout() {
    this.logoutUser().subscribe((result) => {
      this.setToken(null);
      this.menuService.destroyNavbar();
      this.userActivated.next(null);
      this.router.navigate(['']);
    });
  }

  /**
   * Recupera il token (refreshato in caso di bisogno).
   * @returns {Observable<Token>}
   */
  public getRefreshedToken(): Observable<Token> {
    if (this.getToken() == null) {
      return observableOf(null);
    }
    if (!this.isTokenExpired()) {
      return observableOf(this.getToken());
    }
    return this.refreshToken();
  }

  /**
   * Se il token è scaduto.
   * @returns {Boolean}
   */
  public isTokenExpired(): Boolean {
    return this.getToken().valid_until <= new Date().getTime();
  }

  /**
   * If User is autenticated.
   * @returns {boolean}
   */
  public isAuthenticated() {
    return this.getToken() != null;
  }

  /**
   * Authenticated User
   * @returns {any}
   */
  public getUser(): User {
    return this.getToken() ? this.getToken().user : null;
  }

  /**
   * Authenticated User's authorities.
   * @returns {any}
   */
  public getAuthorities(): Authority[] {
    return this.getToken() ? this.getToken().auth : null;
  }

  /**
   * Authenticate username.
   * @returns {string}
   */
  public getUsername(): string {
    return this.getUser() ? null : this.getUser().userName;
  }

}
