import { NoticesPanelComponent } from '../core/frontoffice/notices-panel.component';
import { FrontOfficeService, Notice } from '../core/frontoffice/frontoffice.service';
import { forkJoin } from 'rxjs';
import { CacheService } from '../core/cache.service';
import { ObjectType } from '../common/model/object-type.model';
import { ManageCallService } from '../core/call/manage-call.service';
import { ItMegamenuComponent } from 'design-angular-kit';
import { ToastsComponent } from './toasts.component';
import { Component, HostListener, OnDestroy, OnInit, ViewChild, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { NavigationStart, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { Title } from '@angular/platform-browser';
import { LangChangeEvent, TranslatePipe, TranslateService } from '@ngx-translate/core';
import {
  ItDropdownModule, ItHeaderComponent, ItIconComponent, ItNavBarModule,
} from 'design-angular-kit';
import { Subscription } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import { User } from '../auth/model/user.model';
import { ApiMessage, ApiMessageService, MessageType } from '../core/api-message.service';
import { BackendStatusService } from '../core/backend-status/backend-status.service';
import { MenuService } from '../core/header/menu.service';
import { NavbarMenu } from '../core/header/model/navbar-menu.model';
import { NotifyService } from './notify.service';
import { PushNotificationsService } from '../core/push/push-notifications.service';
import { UserPanelComponent } from './user-panel.component';

/**
 * Intestazione Bootstrap Italia sul modello di GesFor/GERI: header slim CNR con link di supporto,
 * lingua e menu utente, brand dell'applicazione e barra di navigazione.
 * Le voci del menu e i relativi permessi arrivano da MenuService (controllo /v1/pcheck).
 */
@Component({
  selector: 'app-header',
  standalone: true,
  imports: [CommonModule, RouterLink, RouterLinkActive, TranslatePipe, ItHeaderComponent, ItNavBarModule, NoticesPanelComponent,
    ItDropdownModule, ItIconComponent, ToastsComponent, ItMegamenuComponent, UserPanelComponent],
  templateUrl: './header.component.html',
  styles: `
    .brand-logo { height: 56px; width: auto; margin-right: .75rem; flex-shrink: 0; }
    :host ::ng-deep .it-header-center-wrapper.it-small-header .brand-logo { height: 36px; }
    @media (max-width: 991.98px) {
      .brand-logo { height: 36px; margin-right: .5rem; }
    }
  `,
})
export class HeaderComponent implements OnInit, OnDestroy {
  /**
   * Sesso dell'utente: quello del profilo o, se manca, dal codice fiscale (giorno di nascita oltre 40 per le donne;
   * nei codici con omocodia le cifre sono sostituite da lettere L-V).
   */
  static sesso(user: any): string {
    if (user && (user.sesso === 'F' || user.sesso === 'M')) {
      return user.sesso;
    }
    const cf = String(user && (user.codicefiscale || user.codiceFiscale) || '').toUpperCase();
    if (cf.length !== 16) {
      return null;
    }
    const digit = (c: string) => /[0-9]/.test(c) ? Number(c) : 'LMNPQRSTUV'.indexOf(c);
    const day = digit(cf.charAt(9)) * 10 + digit(cf.charAt(10));
    return day > 40 ? 'F' : 'M';
  }

  @ViewChild(ItHeaderComponent) private readonly header?: ItHeaderComponent;

  private readonly authService = inject(AuthService);
  private readonly menuService = inject(MenuService);
  private readonly apiMessageService = inject(ApiMessageService);
  private readonly translateService = inject(TranslateService);
  private readonly notify = inject(NotifyService);
  private readonly titleService = inject(Title);
  private readonly router = inject(Router);
  private readonly manageCallService = inject(ManageCallService);
  private readonly cacheService = inject(CacheService);
  private readonly pushNotificationsService = inject(PushNotificationsService);
  private readonly frontOfficeService = inject(FrontOfficeService);
  /** Avvisi in corso di validità e pannello laterale che li mostra. */
  public notices: Notice[] = [];
  /** Su smartphone (sotto lg) la barra superiore mostra "CNR" invece del nome completo. */
  public compactSlim = typeof window !== 'undefined' && window.matchMedia
    ? window.matchMedia('(max-width: 991.98px)').matches : false;
  public noticesOpen = false;

  public user: User = null;
  public navbarMenu: NavbarMenu = null;
  public lang = 'it';
  public panelOpen = false;

  /** Iniziali di nome e cognome, mostrate su smartphone nel pulsante dell'utente. */
  initials(): string {
    return ((this.user?.firstName || '').charAt(0) + (this.user?.lastName || '').charAt(0)).toUpperCase() || 'U';
  }
  private readonly subscriptions = new Subscription();

  ngOnInit(): void {
    this.lang = localStorage.getItem('lang') || (this.translateService.getBrowserLang() === 'en' ? 'en' : 'it');
    this.language(this.lang);
    if (this.authService.isAuthenticated()) {
      this.user = this.authService.getUser();
    }
    this.loadMegaMenus();
    this.frontOfficeService.notices().subscribe(notices => this.notices = notices);
    if (typeof window !== 'undefined' && window.matchMedia) {
      const query = window.matchMedia('(max-width: 991.98px)');
      query.addEventListener('change', event => this.compactSlim = event.matches);
    }
    this.subscriptions.add(this.router.events.subscribe(event => {
      if (event instanceof NavigationStart) {
        this.openMega = null;
      }
    }));
    this.subscriptions.add(this.authService.userActivated.subscribe((user: User) => {
      this.user = user;
      this.loadMegaMenus();
      if (user) {
        const welcome = HeaderComponent.sesso(user) === 'F' ? 'layout.welcome_F' : 'layout.welcome';
        this.notify.success(this.translateService.instant(welcome, { value: user.firstName || user.userName }), ' ');
      }
      this.menuService.evaluateNavbar();
    }));
    this.subscriptions.add(this.menuService.navbarEvaluated.subscribe(navbarMenu => this.navbarMenu = navbarMenu));
    this.menuService.evaluateNavbar();
    this.subscriptions.add(this.apiMessageService.onApiMessage.subscribe((message: ApiMessage) => this.show(message)));
    // PWA: nuova versione scaricata dal service worker, da attivare ricaricando la pagina
    this.subscriptions.add(this.pushNotificationsService.versionReady().subscribe(ready => {
      if (ready) {
        this.notify.info(this.translateService.instant('push.update_ready'), ' ');
      }
    }));
    this.subscriptions.add(this.translateService.onLangChange.subscribe((_: LangChangeEvent) =>
      this.titleService.setTitle(this.translateService.instant('home.title'))));
  }

  /** Le voci di primo livello con un percorso (es. Le mie domande). */
  get links() {
    return (this.navbarMenu?.menus || []).filter(menu => menu.path && menu.active && !this.isSupport(menu.path));
  }

  /**
   * I menu con sottovoci (Amministrazione): visibili se almeno una voce è permessa.
   * "Configura nuovo Bando" è nel MegaMenu "Gestore".
   */
  get dropdowns() {
    return (this.navbarMenu?.menus || []).filter(menu => menu.items && menu.items.some(item => item.active) &&
      menu.name !== 'call.manage' && menu.name !== 'library.menu');
  }

  /* ---- MegaMenu "Documenti": documentazione, graduatorie, PTA e modelli per tipologia ---- */

  /** Voci permesse (RBAC delle pagine legacy); senza accesso solo la documentazione, che è pubblica. */
  get libraryItems() {
    const menu = (this.navbarMenu?.menus || []).find(item => item.name === 'library.menu');
    return (menu?.items || []).filter(item => item.active && item.path !== '/modelli' && (this.user || item.path === '/manuali'));
  }

  /** Modelli per tipologia di bando: per i gestori (come nel legacy) con il permesso della pagina "modelli". */
  get showModels(): boolean {
    const menu = (this.navbarMenu?.menus || []).find(item => item.name === 'library.menu');
    const models = (menu?.items || []).find(item => item.path === '/modelli');
    return !!this.user && !!models && models.active && !!this.modelGroups.length &&
      (!!this.managerCalls.length || !!this.newCallGroups.length || !!this.user?.capabilities?.isAdmin);
  }

  /** Tipologie di bando per i modelli (albero della cache jsonlistCallType). */
  public modelGroups: { key?: string, label: string, items: { key: string, label: string }[] }[] = [];

  /** Cartella dei modelli di una tipologia (come il legacy: Modelli/ + chiave con "_" al posto di ":"). */
  modelsQuery(key: string) {
    return { folder: 'Modelli/' + key.replace(/:/g, '_'), type: key };
  }

  private buildModelGroups(tree: any[]): void {
    const label = (item: any) => item.label || item.defaultLabel || '';
    const single: { key: string, label: string }[] = [];
    const groups: { key?: string, label: string, items: { key: string, label: string }[] }[] = [];
    (tree || []).forEach(item => {
      if (item.childs && item.childs.length) {
        groups.push({ key: item.key, label: label(item), items: item.childs.map((child: any) => ({ key: child.key, label: label(child) })) });
      } else {
        single.push({ key: item.key, label: label(item) });
      }
    });
    this.modelGroups = single.length ? [{ label: '', items: single }, ...groups] : groups;
  }

  /**
   * "Nuovo bando" nel MegaMenu "Gestore": albero delle tipologie (cache jsonlistCallType) ridotto a quelle che
   * l'utente può creare (GET /v1/call/enable-types), come common.enableTypeCalls nel frontend legacy.
   */
  public newCallGroups: { label: string, items: { key: string, label: string }[] }[] = [];

  /** Etichetta di una tipologia di bando: traduzione, etichetta del backend o testo leggibile dalla chiave. */
  typeLabel(key: string, fallback?: string): string {
    if (!key) {
      return fallback || '';
    }
    const translated = this.translateService.instant(key);
    if (translated && translated !== key) {
      return translated;
    }
    return fallback && fallback !== key ? fallback : ObjectType.readable(key);
  }

  private buildNewCallGroups(tree: any[], enabled: string[]): void {
    const allowed = new Set(enabled || []);
    // etichetta di riserva (dal backend); la traduzione si applica in visualizzazione (typeLabel)
    const label = (item: any) => item.label || item.defaultLabel || '';
    const groups: { label: string, items: { key: string, label: string }[] }[] = [];
    const single: { key: string, label: string }[] = [];
    (tree || []).forEach(item => {
      if (item.childs && item.childs.length) {
        const children = item.childs.filter((child: any) => allowed.has(child.key)).map((child: any) => ({ key: child.key, label: label(child) }));
        if (allowed.has(item.key)) {
          children.unshift({ key: item.key, label: label(item) });
        }
        if (children.length) {
          groups.push({ key: item.key, label: label(item), items: children } as any);
        }
      } else if (allowed.has(item.key)) {
        single.push({ key: item.key, label: label(item) });
      }
    });
    this.newCallGroups = single.length ? [{ label: '', items: single }, ...groups] : groups;
  }

  /** HelpDesk, FAQ e Contatti stanno nell'header slim, come i link secondari di GesFor. */
  get support() {
    return (this.navbarMenu?.menus || []).filter(menu => menu.path && this.isSupport(menu.path));
  }

  /** FAQ e Contatti in alto; l'HelpDesk sta nel menu principale accanto a Home. */
  private isSupport(path: string): boolean {
    return path.startsWith('/configurazione/') && !path.includes('helpdesk');
  }

  /* ---- MegaMenu "Gestore" e "Commissioni" ---- */

  public managerCalls: any[] = [];
  public commissionCalls: any[] = [];
  /** Configurazione del video sulla parità di genere e stato per l'utente (visto o no). */
  public commissionGender: {enabled: boolean, watched: boolean} = null;
  public openMega: string = null;
  private megaRequests = new Subscription();

  private loadMegaMenus(): void {
    this.megaRequests.unsubscribe();
    this.megaRequests = new Subscription();
    this.managerCalls = [];
    this.commissionCalls = [];
    this.commissionGender = null;
    this.newCallGroups = [];
    this.modelGroups = [];
    this.openMega = null;
    if (!this.user) {
      return;
    }
    this.megaRequests.add(this.manageCallService.managerCalls(50).subscribe(calls => this.managerCalls = calls || []));
    this.megaRequests.add(this.manageCallService.commissionCalls().subscribe(calls => {
      this.commissionCalls = calls || [];
      // video sulla parità di genere: per chi è in almeno una commissione, se previsto dalla configurazione
      if (this.commissionCalls.length) {
        this.megaRequests.add(this.manageCallService.commissionGender()
          .subscribe(config => this.commissionGender = config, () => this.commissionGender = null));
      }
    }));
    this.megaRequests.add(forkJoin([this.cacheService.cache(), this.manageCallService.enableTypes()])
      .subscribe(([cache, enabled]: [any, string[]]) => {
        this.buildNewCallGroups(cache && cache.jsonlistCallType, enabled);
        this.buildModelGroups(cache && cache.jsonlistCallType);
      }));
  }

  /** Scadenza già passata (millisecondi). */
  isPast(time: number): boolean {
    return !!time && time < Date.now();
  }

  /** Bandi della commissione, senza la voce per la parità di genere (mostrata a parte). */
  get commissionOnlyCalls(): any[] {
    if (this.commissionSortedFor !== this.commissionCalls) {
      this.commissionSortedFor = this.commissionCalls;
      // prima i bandi in cui si è abilitati come commissario, mantenendo l'ordine del backend (dal più recente)
      const calls = this.commissionCalls.filter(call => call.id !== 'commission-gender');
      this.commissionSorted = [...calls.filter(call => call.abilitato), ...calls.filter(call => !call.abilitato)];
    }
    return this.commissionSorted;
  }
  private commissionSortedFor: any[];
  private commissionSorted: any[] = [];

  /** Intestazioni "abilitato"/"componente" solo se ci sono bandi di entrambi i tipi. */
  get hasCommissionSections(): boolean {
    const calls = this.commissionOnlyCalls;
    return calls.some(call => call.abilitato) && calls.some(call => !call.abilitato);
  }

  get hasCommissionGender(): boolean {
    return (!!this.commissionGender?.enabled && this.commissionOnlyCalls.length > 0) ||
      this.commissionCalls.some(call => call.id === 'commission-gender');
  }

  /** Divide un elenco in colonne per il MegaMenu. */
  columns<T>(items: T[], count = 2): T[][] {
    const size = Math.ceil((items || []).length / count) || 1;
    return Array.from({ length: count }, (_, i) => (items || []).slice(i * size, (i + 1) * size)).filter(c => c.length);
  }

  toggleMega(name: string, event: Event): void {
    event.stopPropagation();
    this.openMega = this.openMega === name ? null : name;
    if (this.openMega) {
      setTimeout(() => this.fitPanel());
    }
  }

  /** Pannelli dei menu: se uscirebbero dallo schermo a destra si spostano a sinistra quanto basta. */
  private fitPanel(): void {
    const panel = document.querySelector<HTMLElement>('.nav-panel-item.show .nav-panel');
    if (!panel || !window.matchMedia('(min-width: 992px)').matches) {
      return;
    }
    panel.style.transform = '';
    const rect = panel.getBoundingClientRect();
    const overflow = rect.right - (document.documentElement.clientWidth - 16);
    if (overflow > 0) {
      panel.style.transform = 'translateX(' + (-Math.min(overflow, rect.left - 16)) + 'px)';
    }
  }

  closeMega(): void {
    this.openMega = null;
    this.closeMenu();
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (this.openMega && !(event.target as HTMLElement)?.closest('.megamenu, .nav-panel-item')) {
      this.openMega = null;
    }
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.openMega = null;
  }

  language(lang: string): void {
    this.lang = lang === 'en' ? 'en' : 'it';
    localStorage.setItem('lang', this.lang);
    this.translateService.use(this.lang).subscribe();
  }

  /** Su mobile chiude il menu dopo la scelta di una voce. */
  closeMenu(): void {
    if (window.matchMedia('(max-width: 991.98px)').matches) {
      this.header?.toggleCollapse();
    }
  }

  logout(): void {
    this.authService.logout();
    this.notify.success(this.translateService.instant('layout.logout_done'), ' ');
    this.router.navigateByUrl('/');
  }

  private readonly backendStatus = inject(BackendStatusService);

  private show(message: ApiMessage): void {
    // con il backend non raggiungibile la pagina di cortesia spiega già il problema: niente notifiche di errore
    if (message.type === MessageType.ERROR && this.backendStatus.unavailable()) {
      return;
    }
    const text = message.message ? this.translateService.instant(message.message) : '';
    switch (message.type) {
      case MessageType.SUCCESS: this.notify.success(text); break;
      case MessageType.ERROR: this.notify.error(text); break;
      case MessageType.WARNING: this.notify.warning(text); break;
      default: this.notify.info(text);
    }
  }

  ngOnDestroy(): void {
    this.subscriptions.unsubscribe();
  }
}
