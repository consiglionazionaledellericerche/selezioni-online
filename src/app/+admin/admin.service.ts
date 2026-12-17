import { Injectable } from '@angular/core';
import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError, switchMap } from 'rxjs/operators';
import { ConfigService } from '../core/config.service';
import { ApiMessageService, MessageType } from '../core/api-message.service';

export interface AuthorityAttr {
  id: string;
  type: 'GROUP' | 'USER';
  shortName: string;
  fullName: string;
  displayName: string;
  authorityId: string;
  allowableActions: string[];
}

/** Ruoli assegnabili sul nodo di un gruppo o di un utente (come nel legacy). */
export type AuthorityRole = 'FullControl' | 'Read' | 'Write';

export interface Authority {
  attr: AuthorityAttr;
  data: string;
}

export interface Permission {
  id: string;
  method: 'GET' | 'POST' | 'PUT' | 'DELETE';
  list: 'whitelist' | 'blacklist';
  type: 'all' | 'group' | 'user';
  authority?: string;
}

/** Persona dell'anagrafica commissari/RdP (GET /v1/call/registry/...). */
export interface RegistryPerson {
  key: string;
  username?: string;
  cognome?: string;
  nome?: string;
  qualifica?: string;
  email?: string;
  /** Commissari: numero di incarichi. */
  incarichi?: number;
  /** Dati dell'utenza (solo per chi ha uno username). */
  account?: RegistryAccount;
}

/** Utenza Alfresco di un commissario o RdP. */
export interface RegistryAccount {
  username: string;
  cognome?: string;
  nome?: string;
  email?: string;
  emailEsterna?: string;
  telefono?: string;
  matricola?: number;
  codiceFiscale?: string;
  /** Utenza CNR (LDAP) o esterna. */
  ldap?: boolean;
  disabilitata?: boolean;
  /** L'utente non esiste (più). */
  notFound?: boolean;
  /** Video sulla parità di genere visto. */
  videoGender?: boolean;
}

/** Bando di una persona dell'anagrafica; ruolo solo per i commissari. */
export interface RegistryCall {
  id: string;
  objectTypeId?: string;
  codice?: string;
  descrizione?: string;
  profilo?: string;
  struttura?: string;
  sede?: string;
  dataFine?: number;
  ruolo?: string;
}

/** Pagina della ricerca di commissari o RdP. */
export interface RegistryPage {
  items: RegistryPerson[];
  nextSkip: number;
  hasMore: boolean;
  /** Commissari: incarichi trovati in tutto (-1 se il repository non lo indica); RdP: persone trovate. */
  total?: number;
  /** Commissari: la visione del video sulla parità di genere è prevista. */
  videoGender?: boolean;
}

export type CacheName = 'bulkinfo' | 'application' | 'call' | 'jasper' | 'sedi' | 'labels' | 'types' | 'all';

/**
 * Client delle API /openapi/v1/admin di cool-jconon.
 */
@Injectable()
export class AdminService {

  public static URL = '/v1/admin';
  public static REGISTRY = '/v1/call/registry';

  constructor(
    private httpClient: HttpClient,
    private configService: ConfigService,
    private apiMessageService: ApiMessageService
  ) {}

  /* Gruppi e gestori */

  groupsRoot(): Observable<any> {
    return this.get('/groups/root');
  }

  groupChildren(fullName?: string, zones?: string): Observable<Authority[]> {
    return this.get('/groups/children', this.params({fullName, zones}));
  }

  searchGroups(filter: string): Observable<{groups: {authorityName: string, authorityDisplayName: string, nodeRef: string}[]}> {
    return this.get('/groups/search', this.params({filter, maxItems: '50'}));
  }

  groupMembers(groupName: string): Observable<string[]> {
    return this.get('/groups/members', this.params({groupName}));
  }

  groupMetadata(nodeRef: string): Observable<any> {
    return this.get('/groups/metadata', this.params({nodeRef}));
  }

  /** Nome visualizzato di un gruppo (azione "modifica"). */
  updateGroupDisplayName(nodeRef: string, displayName: string): Observable<any> {
    return this.call(apiBase => this.httpClient.put(apiBase + AdminService.URL + '/groups/display-name', {nodeRef, displayName}));
  }

  /** Autorizzazioni sul nodo di un gruppo o di un utente (azione "autorizzazioni"). */
  groupAcl(nodeRef: string): Observable<any> {
    return this.get('/groups/acl', this.params({nodeRef}));
  }

  addGroupAcl(nodeRef: string, authority: string, role: AuthorityRole): Observable<any> {
    return this.call(apiBase => this.httpClient.post(apiBase + AdminService.URL + '/groups/acl', {nodeRef, authority, role}));
  }

  removeGroupAcl(nodeRef: string, authority: string, role: AuthorityRole): Observable<any> {
    return this.call(apiBase => this.httpClient.delete(apiBase + AdminService.URL + '/groups/acl',
      {params: this.params({nodeRef, authority, role})}));
  }

  setGroupAclInherited(nodeRef: string, value: boolean): Observable<any> {
    return this.call(apiBase => this.httpClient.put(apiBase + AdminService.URL + '/groups/acl/inherited', null,
      {params: this.params({nodeRef, value})}));
  }

  saveGroup(group: any): Observable<any> {
    return this.call(apiBase => this.httpClient.post(apiBase + AdminService.URL + '/groups', group));
  }

  saveGestori(group: any): Observable<any> {
    return this.call(apiBase => this.httpClient.post(apiBase + AdminService.URL + '/gestori', group));
  }

  deleteGroup(groupName: string, cascade = false): Observable<any> {
    return this.call(apiBase => this.httpClient.delete(apiBase + AdminService.URL + '/groups',
      {params: this.params({groupName, cascade: String(cascade)})}));
  }

  addGroupChild(parentGroupName: string, childName: string): Observable<any> {
    return this.call(apiBase => this.httpClient.post(apiBase + AdminService.URL + '/groups/children',
      {parent_group_name: parentGroupName, child_name: childName}));
  }

  removeGroupChild(parentNodeRef: string, childFullName: string): Observable<any> {
    return this.call(apiBase => this.httpClient.delete(apiBase + AdminService.URL + '/groups/children',
      {params: this.params({parentNodeRef, childFullName})}));
  }

  /* Utenti */

  searchUsers(filters: {[key: string]: any}): Observable<{people: any[]}> {
    return this.get('/users', this.params(filters));
  }

  user(userName: string): Observable<any> {
    return this.get('/users/' + encodeURIComponent(userName));
  }

  userGroups(userName: string): Observable<{groups: {itemName: string, displayName: string}[]}> {
    return this.get('/users/' + encodeURIComponent(userName) + '/groups');
  }

  updateUser(userName: string, user: any): Observable<any> {
    return this.call(apiBase => this.httpClient.put(apiBase + AdminService.URL + '/users/' + encodeURIComponent(userName), user));
  }

  deleteUser(userName: string): Observable<any> {
    return this.call(apiBase => this.httpClient.delete(apiBase + AdminService.URL + '/users/' + encodeURIComponent(userName)));
  }

  setUserEnabled(userName: string, enabled: boolean): Observable<{enabled: boolean}> {
    return this.call(apiBase => this.httpClient.post<{enabled: boolean}>(
      apiBase + AdminService.URL + '/users/' + encodeURIComponent(userName) + '/enabled', null,
      {params: this.params({enabled: String(enabled)})}));
  }

  /* RBAC */

  rbac(): Observable<any> {
    return this.get('/rbac');
  }

  addPermission(permission: Permission): Observable<any> {
    return this.call(apiBase => this.httpClient.post(apiBase + AdminService.URL + '/rbac', permission));
  }

  deletePermission(permission: Permission): Observable<any> {
    return this.call(apiBase => this.httpClient.delete(apiBase + AdminService.URL + '/rbac',
      {params: this.params(permission as any)}));
  }

  /* Cache */

  resetCache(name: CacheName): Observable<any> {
    return this.call(apiBase => this.httpClient.post(apiBase + AdminService.URL + '/cache/reset/' + name, null));
  }

  /* Ispettore viste */

  typesTree(): Observable<any[]> {
    return this.get('/types-tree');
  }

  bulkInfo(type: string, kind: string, name = 'all'): Observable<any> {
    // un tipo puo' non definire tutte le viste: l'errore viene gestito dal chiamante senza notifica
    return this.call(apiBase => this.httpClient.get(apiBase + AdminService.URL + '/bulkinfo/' + kind + '/' +
      encodeURIComponent(name), {params: this.params({type})}), false);
  }

  /* Console JS */

  jsConsole(command: string): Observable<{error?: string, logs?: string[], output?: {content: any}}> {
    return this.call(apiBase => this.httpClient.post<any>(apiBase + AdminService.URL + '/js-console', {command}), false);
  }

  /* ---------------------------------------------------------------- */

  /* Commissari e RdP (amministratori e gruppo CONCORSI) */

  /**
   * Commissari, a pagine di max persone (ordine cognome e nome) con i dati dell'utenza; skip è la posizione restituita
   * dalla pagina precedente (nextSkip). filter: prima parola sul cognome, seconda sul nome.
   */
  registryCommissioners(skip: number, max: number, filter?: string): Observable<RegistryPage> {
    return this.call(apiBase => this.httpClient.get<RegistryPage>(apiBase + AdminService.REGISTRY + '/commissioners',
      {params: this.params({skip, max, filter})}));
  }

  /** Commissario con utenza: per username; senza utenza: per cognome e nome. */
  registryCommissionerCalls(person: RegistryPerson): Observable<RegistryCall[]> {
    const params = person.username ? this.params({username: person.username}) :
      this.params({cognome: person.cognome, nome: person.nome});
    return this.call(apiBase => this.httpClient.get<RegistryCall[]>(apiBase + AdminService.REGISTRY + '/commissioners/calls', {params}));
  }

  /** Responsabili del procedimento, a pagine di max persone con i dati dell'utenza; filter sullo username. */
  /** Estrazione Excel dei commissari in background: restituisce l'email a cui arriverà il link al file. */
  registryCommissionersExport(): Observable<{ email: string }> {
    return this.call(apiBase => this.httpClient.post<{ email: string }>(apiBase + AdminService.REGISTRY + '/commissioners/export', null));
  }

  /** Estrazione Excel dei responsabili del procedimento in background: restituisce l'email a cui arriverà il link. */
  registryRdpExport(): Observable<{ email: string }> {
    return this.call(apiBase => this.httpClient.post<{ email: string }>(apiBase + AdminService.REGISTRY + '/rdp/export', null));
  }

  registryRdp(skip: number, max: number, filter?: string): Observable<RegistryPage> {
    return this.call(apiBase => this.httpClient.get<RegistryPage>(apiBase + AdminService.REGISTRY + '/rdp',
      {params: this.params({skip, max, filter})}));
  }

  registryRdpCalls(username: string): Observable<RegistryPerson & { calls: RegistryCall[] }> {
    return this.call(apiBase => this.httpClient.get<RegistryPerson & { calls: RegistryCall[] }>(
      apiBase + AdminService.REGISTRY + '/rdp/calls', {params: this.params({username})}));
  }

  /** Toglie la persona dal gruppo RdP di un bando. */
  registryRdpRemoveFromCall(username: string, callId: string): Observable<{ removed: number }> {
    return this.call(apiBase => this.httpClient.delete<{ removed: number }>(
      apiBase + AdminService.REGISTRY + '/rdp/calls', {params: this.params({username, callId})}));
  }

  /** Toglie la persona dai gruppi RdP di tutti i bandi. */
  registryRdpRemoveFromAll(username: string): Observable<{ removed: number }> {
    return this.call(apiBase => this.httpClient.delete<{ removed: number }>(
      apiBase + AdminService.REGISTRY + '/rdp', {params: this.params({username})}));
  }

  private get<T = any>(path: string, params?: HttpParams): Observable<T> {
    return this.call(apiBase => this.httpClient.get<T>(apiBase + AdminService.URL + path, {params}));
  }

  private call<T>(request: (apiBase: string) => Observable<T>, notify = true): Observable<T> {
    return this.configService.getApiBase().pipe(
      switchMap(apiBase => request(apiBase)),
      catchError((error: HttpErrorResponse) => {
        const message = error.status === 403 ? 'admin.error.forbidden' :
          (error.error && (error.error.message || error.error.error)) || 'admin.error.generic';
        if (notify) {
          this.apiMessageService.sendMessage(MessageType.ERROR, message);
        }
        return throwError(message);
      })
    );
  }

  private params(values: {[key: string]: any}): HttpParams {
    let params = new HttpParams();
    Object.keys(values || {})
      .filter(key => values[key] !== undefined && values[key] !== null && values[key] !== '')
      .forEach(key => params = params.set(key, String(values[key])));
    return params;
  }
}
