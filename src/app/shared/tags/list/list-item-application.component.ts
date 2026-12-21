import { ObjectType } from '../../../common/model/object-type.model';
import { TranslateService } from '@ngx-translate/core';
import { ManageCallService } from '../../../core/call/manage-call.service';
import {Component, ElementRef, EventEmitter, Input, Output, ViewChild} from '@angular/core';
import {Application} from '../../../core/application/application.model';
import {ActivatedRoute, Router} from '@angular/router';
import { AllowableAction } from '../../../common/model/allowableaction.enum';
import { User } from '../../../auth/model/user.model';
import { PrintApplicationComponent } from '../../../core/application/print-application.component';
import { ModalService } from '../../modal/modal.service';
import { ModalConfirmComponent } from '../wizard/modal-confirm.component';
import { ApplicationService } from '../../../core/application/application.service';
import { EsclusioneRiununcia } from '../../../core/application/esclusione-rinuncia.enum';
import { ApplicationOperation } from '../../../core/application/application-operations.service';
import { ApplicationOperationModalComponent } from '../../../core/application/operations/application-operation-modal.component';
import { ApplicationScoresModalComponent } from '../../../core/application/operations/application-scores-modal.component';
import { ReperibilitaModalComponent } from '../../../dynamic/affix/reperibilita-modal.component';
import { ApplicationEvaluationModalComponent } from '../../../core/application/operations/application-evaluation-modal.component';
import { ApplicationWinnerModalComponent } from '../../../core/application/operations/application-winner-modal.component';

interface ApplicationAction {
  label: string;
  icon: string;
  danger?: boolean;
  action: () => void;
}

@Component({
  standalone: false,
  selector: 'app-list-item-application',
  template: `
    <article *ngIf="item" class="app-row card shadow-sm rounded mb-3" [ngClass]="'app-row--' + (item.isProvvisoria() ? 'draft' : 'sent')">
      <div class="row g-0">
        <!-- dati della domanda -->
        <div class="col-lg-8 p-3 p-lg-4">
          <div class="d-flex flex-wrap align-items-center gap-2 mb-2">
            <!-- tipologia del bando, come nell'elenco dei bandi -->
            <span *ngIf="item.call?.objectTypeId" class="badge rounded-pill call-type">{{ callType() }}</span>
            <span class="badge rounded-pill" [ngClass]="item.isProvvisoria() ? 'bg-warning text-white' : 'bg-success'">
              {{ 'application.state.' + item.stato_domanda | translate }}
            </span>
            <span *ngIf="showEsclusione()" class="badge rounded-pill" [ngClass]="item.isSospesa() ? 'bg-warning text-white' : 'bg-danger'">
              {{ 'application.esclusione.' + item.esclusione_rinuncia | translate }}
            </span>
          </div>
          <ng-content></ng-content>
        </div>
        <!-- date e azioni -->
        <div class="col-lg-4 p-3 p-lg-4 app-side d-flex flex-column">
          <div class="mb-3">
            <div class="small text-secondary">{{ (item.isProvvisoria() ? 'layout.application_modified' : 'layout.application_sent') | translate }}</div>
            <div class="h6 mb-1">{{ (item.isProvvisoria() ? item.lastModificationDate : item.data_domanda) | date:'dd/MM/yyyy HH:mm' }}</div>
            <!-- protocollo assegnato alla domanda inviata, come nel legacy -->
            <div *ngIf="item.protocollo_numero" class="small app-protocol">
              <svg class="icon icon-xs icon-secondary me-1" aria-hidden="true"><use href="/bootstrap-italia/dist/svg/sprites.svg#it-file"></use></svg>
              {{ 'application.protocol' | translate:{ value: item.protocollo_numero } }}<ng-container *ngIf="item.protocollo_data"> {{ 'application.protocol_date' | translate:{ value: (item.protocollo_data | date:'dd/MM/yyyy') } }}</ng-container>
            </div>
            <div *ngIf="item.call?.data_fine_invio_domande" class="small" [ngClass]="isActive ? 'text-secondary' : 'text-danger'">
              {{ (isExpired ? 'call.data_fine_invio_domande_scaduto' : 'call.data_fine_invio_domande') | translate }} {{ item.call.data_fine_invio_domande | date:'dd/MM/yyyy HH:mm' }}
            </div>
          </div>
          <div class="mt-auto d-flex flex-wrap align-items-center gap-2">
            <a *ngIf="(isActive && isDomandaProvvisoria && isOwner()) || user?.capabilities?.isAdmin" class="btn btn-primary btn-sm" href="javascript:"
               (click)="newApplication()">
              <svg class="icon icon-white icon-sm me-1"><use href="/bootstrap-italia/dist/svg/sprites.svg#it-pencil"></use></svg>
              {{ 'application.edit' | translate }}
            </a>
            <!-- riapertura: azione che annulla l'invio, quindi in evidenza come avvertimento e con conferma -->
            <button *ngIf="isActive && isDomandaConfermata && (isOwner() || user?.capabilities?.isAdmin)" type="button"
                    class="btn btn-sm btn-reopen" [disabled]="reopening" (click)="reopenApplication()">
              <span *ngIf="reopening" class="spinner-border spinner-border-sm me-1" aria-hidden="true"></span>
              <svg *ngIf="!reopening" class="icon icon-sm me-1" aria-hidden="true"><use href="/bootstrap-italia/dist/svg/sprites.svg#it-exchange-circle"></use></svg>
              {{ 'application.reopen' | translate }}
            </button>
            <button type="button" class="btn btn-outline-primary btn-sm btn-action" (click)="printApplication()"
                    [itTooltip]="'application.print.application' | translate">
              <svg class="icon icon-primary icon-sm"><use href="/bootstrap-italia/dist/svg/sprites.svg#it-print"></use></svg>
              <span class="visually-hidden">{{ 'application.print.application' | translate }}</span>
            </button>
            <button *ngIf="canZip()" type="button" class="btn btn-outline-primary btn-sm btn-action" (click)="downloadZip()"
                    [disabled]="zipping" [itTooltip]="'application.download_zip' | translate">
              <svg class="icon icon-primary icon-sm"><use href="/bootstrap-italia/dist/svg/sprites.svg#it-file-compressed"></use></svg>
              <span class="visually-hidden">{{ 'application.download_zip' | translate }}</span>
            </button>
            <button *ngIf="canCopy" type="button" class="btn btn-outline-primary btn-sm btn-action" (click)="copyApplication()"
                    [itTooltip]="'application.copy' | translate">
              <svg class="icon icon-primary icon-sm"><use href="/bootstrap-italia/dist/svg/sprites.svg#it-copy"></use></svg>
              <span class="visually-hidden">{{ 'application.copy' | translate }}</span>
            </button>
            <button *ngIf="canWinner()" type="button" class="btn btn-success btn-sm" (click)="openWinner()">
              <svg class="icon icon-white icon-sm me-1"><use href="/bootstrap-italia/dist/svg/sprites.svg#it-inbox"></use></svg>
              {{ 'application_operations.winner.button' | translate }}
            </button>
            <it-dropdown *ngIf="operations().length" mode="button" color="secondary" class="more-actions more-actions--label">
              <span button class="d-inline-flex align-items-center">
                <svg class="icon icon-sm me-1"><use href="/bootstrap-italia/dist/svg/sprites.svg#it-list"></use></svg>
                <span>{{ 'application_operations.menu' | translate }}</span>
              </span>
              <ng-container list>
                <li *ngFor="let op of operations()">
                  <a class="dropdown-item list-item" [class.text-danger]="op.danger" href="javascript:" (click)="op.action()">
                    <svg class="icon icon-sm me-2" [ngClass]="op.danger ? 'icon-danger' : 'icon-primary'"><use [attr.href]="'/bootstrap-italia/dist/svg/sprites.svg#' + op.icon"></use></svg>{{ op.label | translate }}
                  </a>
                </li>
              </ng-container>
            </it-dropdown>
            <app-show-children-modal
              [show_date]="'true'"
              [typeId]="'P:jconon_attachment:generic_document'"
              [queryName]="'jconon_attachment:generic_document'"
              [parentId]="item.objectId"
              [uploadTypes]="integrationTypes()"
              [uploadAspect]="['P:jconon_attachment:generic_document']"
              [uploadProperties]="{ 'jconon_attachment:user': item.user }"
              [modal_title]="'application.attach_to' | translate">
            </app-show-children-modal>
          </div>
        </div>
      </div>
    </article>
    `,
  styles: [`
    .call-type { background: var(--app-primary-light); color: var(--app-primary); font-weight: 600; }
    .app-row { border-left: 4px solid #008758; transition: box-shadow .15s ease; }
    .app-row::after { display: none; }
    .app-row:hover { box-shadow: 0 .5rem 1rem rgba(0,0,0,.12) !important; }
    .app-row--draft { border-left-color: #cc7a00; }
    .app-side { background: #f7f9fc; border-top-right-radius: inherit; border-bottom-right-radius: inherit; }
    @media (min-width: 992px) { .app-side { border-left: 1px solid #e3e8ee; } }
  `],

})
export class ListItemApplicationComponent {

  constructor(
    private router: Router, 
    private route: ActivatedRoute,
    private modalService: ModalService,
    private manageCallService: ManageCallService,
    private translateService: TranslateService,
    private applicationService: ApplicationService,
  ) {}

  @Input() item: Application = null;

  @Input() user: User;

  @Input() showRoute = 'show/';

  @Input() editRoute = 'edit/';

  @Input() deleteRoute = 'delete/';

  @Input() editValiditaRoute = 'editvalidita/';

  @Input() hasEditValidita = false;

  @Input() noEdit = false;

  @Output() onReopen = new EventEmitter();

  @Output() onCopy = new EventEmitter();

  /** Emesso dopo un'operazione sulla domanda (esclusione, riammissione, punteggi...), per ricaricare l'elenco. */
  @Output() changed = new EventEmitter<void>();

  private operationsFor: Application;
  private operationsCache: ApplicationAction[] = [];

  /** Abilita la voce "Copia domanda": va attivata solo dove l'utente e' il titolare della domanda. */
  @Input() canCopy = false;

  @Input() filterForm;

  @Input() page;

  public newApplication() {
    this.router.navigate(['/manage-application'],
      {
        relativeTo: this.route,
        queryParams: { 
          callId: this.item.call.getObjectId(), 
          applicationId: this.item.getObjectId()
        }
      });
  }

  /**
   * Menu "Operazioni" (come nel frontend legacy): a bando scaduto, sulle domande inviate, per amministratori,
   * RdP e commissione. Esclusioni, riammissioni, rinunce e reperibilità solo per amministratori e RdP;
   * punteggi finché la graduatoria non è generata.
   */
  public operations(): ApplicationAction[] {
    if (this.operationsFor === this.item) {
      return this.operationsCache;
    }
    this.operationsFor = this.item;
    const call = this.item?.call;
    if (!this.item || !call || !this.user || !this.item.isConfermata() || this.isActive || !this.canEditApplication()) {
      return this.operationsCache = [];
    }
    const user: any = this.user;
    const isRdP = (typeof user.isRdP === 'function' && user.isRdP(call.rdp)) || (typeof user.isConcorsi === 'function' && user.isConcorsi());
    const isCommissione = typeof user.isCommissione === 'function' && user.isCommissione(call.commissione);
    if (!isRdP && !isCommissione) {
      return this.operationsCache = [];
    }
    const actions: ApplicationAction[] = [];
    const esclusa = [EsclusioneRiununcia.ESCLUSA, EsclusioneRiununcia.NON_AMMESSO, EsclusioneRiununcia.RITIRATA]
      .indexOf(this.item.esclusione_rinuncia) !== -1;
    if (isRdP) {
      if (esclusa) {
        actions.push({ label: 'application_operations.riammissione.title', icon: 'it-check-circle', action: () => this.openOperation('riammissione') });
      } else {
        actions.push(
          { label: 'application_operations.esclusione.title', icon: 'it-ban', danger: true, action: () => this.openOperation('esclusione') },
          { label: 'application_operations.ritiro.title', icon: 'it-arrow-down-circle', danger: true, action: () => this.openOperation('ritiro') },
          { label: 'application_operations.rinuncia.title', icon: 'it-minus-circle', danger: true, action: () => this.openOperation('rinuncia') }
        );
      }
    }
    actions.push(
      { label: 'application_operations.comunicazione.title', icon: 'it-mail', action: () => this.openOperation('comunicazione') },
      { label: 'application_operations.convocazione.title', icon: 'it-calendar', action: () => this.openOperation('convocazione') }
    );
    if (call.scheda_valutazione && (isCommissione || (typeof user.isConcorsi === 'function' && user.isConcorsi()))) {
      actions.push({ label: 'application_operations.evaluation.title', icon: 'it-file-xlsx', action: () => this.openEvaluation() });
    }
    if (isRdP) {
      actions.push({ label: 'application_operations.reperibilita.title', icon: 'it-map-marker-circle', action: () => this.openReperibilita() });
    }
    if (!call.graduatoria) {
      actions.push({ label: 'application_operations.scores.title', icon: 'it-star-outline', action: () => this.openScores() });
    }
    return this.operationsCache = actions;
  }

  private openOperation(operation: ApplicationOperation): void {
    const ref = this.modalService.show(ApplicationOperationModalComponent,
      { initialState: { application: this.item, operation }, class: 'modal-lg' });
    ref.content.done.subscribe(() => this.afterChange());
  }

  private openScores(): void {
    const ref = this.modalService.show(ApplicationScoresModalComponent, { initialState: { application: this.item }, class: 'modal-lg' });
    ref.content.done.subscribe(() => this.afterChange());
  }

  private openEvaluation(): void {
    this.modalService.show(ApplicationEvaluationModalComponent, { initialState: { application: this.item }, class: 'modal-lg' });
  }

  /**
   * Allegati che si possono aggiungere alla domanda inviata (come nel legacy): a bando scaduto per il responsabile del
   * procedimento, in ogni momento per amministratori e gruppo CONCORSI. Tipi: gli allegati della domanda previsti dal
   * bando più "Integrazioni alla domanda". Nessun tipo: la finestra resta di sola consultazione.
   */
  public integrationTypes(): { key: string, label: string }[] {
    const call: any = this.item?.call;
    if (this.integrationFor === this.item) {
      return this.integrationCache;
    }
    this.integrationFor = this.item;
    const user: any = this.user;
    if (!call || !user || !this.item.isConfermata()) {
      return this.integrationCache = [];
    }
    // controlli sui gruppi senza i metodi di User: l'utente può essere un oggetto semplice (es. letto dal token salvato)
    const concorsi = ManageCallService.isConcorsi(user);
    const rdp = ManageCallService.isMemberOf(user, call.rdp) || ManageCallService.isMemberOf(user, 'CONCORSI_RDP');
    if (!(concorsi || (rdp && !this.isActive))) {
      return this.integrationCache = [];
    }
    const types: string[] = (call.elenco_association || []).filter((type: string) => !!type);
    return this.integrationCache = [...types.filter(type => type !== ListItemApplicationComponent.INTEGRATION), ListItemApplicationComponent.INTEGRATION]
      .map(key => ({ key, label: key }));
  }
  private static readonly INTEGRATION = 'D:jconon_attachment:integration';
  private integrationFor: Application;
  private integrationCache: { key: string, label: string }[] = [];

  /** Documenti del vincitore: finestra di caricamento aperta nel bando e domanda con esito V. */
  public canWinner(): boolean {
    const call: any = this.item?.call;
    return !!call && !!call.winner_active && this.item.esito_call === 'V' && this.item.isConfermata() &&
      !this.item.esclusione_rinuncia && this.canEditApplication();
  }

  public openWinner(): void {
    this.modalService.show(ApplicationWinnerModalComponent, { initialState: { application: this.item }, class: 'modal-lg' });
  }

  private openReperibilita(): void {
    const ref = this.modalService.show(ReperibilitaModalComponent, { initialState: { application: this.item }, class: 'modal-xl' });
    ref.content.done.subscribe(() => this.afterChange());
  }

  private afterChange(): void {
    this.operationsFor = null;
    this.changed.emit();
  }

  /** Tipologia del bando tradotta (es. "Concorsi Pubblici"), o leggibile dal tipo se manca la traduzione. */
  public callType(): string {
    const type = this.item?.call?.objectTypeId;
    const label = this.translateService.instant(type);
    return label === type ? ObjectType.readable(type) : label;
  }

  public reopening = false;

  /**
   * Riapertura della domanda inviata: conferma (la domanda torna in bozza e va inviata di nuovo), chiamata al backend
   * e apertura in modifica. Gestita qui, così funziona in tutte le liste (prima solo dove la lista ascoltava onReopen).
   */
  public reopenApplication() {
    const modal = this.modalService.show(ModalConfirmComponent, Object.assign(
      { initialState: { body: 'message.application.reopen' } }, { animated: true, class: 'modal-dialog-centered' }));
    modal.content.confirm.subscribe(() => {
      this.reopening = true;
      this.applicationService.reopenApplication(this.item.objectId).subscribe(() => {
        this.reopening = false;
        this.onReopen.emit();
        this.router.navigate(['/manage-application'], {
          queryParams: { callId: this.item.call.objectId, applicationId: this.item.objectId }
        });
      }, () => this.reopening = false);
    });
  }

  public copyApplication() {
    this.onCopy.emit();
  }

  public printApplication() {
    const initialState = {
      'application': this.item
    };
    this.modalService.show(PrintApplicationComponent, Object.assign({initialState}, { animated: true, class: 'modal-dialog-left' }));
  }

  /**
   * Domanda dell'utente collegato: come nel backend (ApplicationService, message.error.caller.user) solo il candidato
   * titolare o un amministratore possono aprirla in modifica o riaprirla; il gruppo CONCORSI no.
   */
  public isOwner(): boolean {
    return !!this.user && !!this.item && this.item.user === this.user.userName;
  }

  public canEditApplication(): boolean {
    return this.item.allowableActions.indexOf(AllowableAction.CAN_CREATE_DOCUMENT) !== -1;
  }

  /** Esclusione, rinuncia o sospensione visibili all'utente (come in precedenza nei template delle liste). */
  public showEsclusione(): boolean {
    try {
      return !!this.item.esclusione_rinuncia && this.item.isShowEsclusioneRiununcia(this.user);
    } catch (e) {
      return !!this.item.esclusione_rinuncia;
    }
  }

  public zipping = false;

  /** Zip della domanda confermata: per il candidato titolare e per chi la vede nelle domande dei candidati. */
  public canZip(): boolean {
    return !!this.item && !this.item.isProvvisoria() && this.item.stato_domanda === 'C';
  }

  public downloadZip(): void {
    this.zipping = true;
    this.manageCallService.exportApplicationZip(this.item.objectId).subscribe(
      () => this.zipping = false,
      () => this.zipping = false);
  }

  get isExpired(): boolean {
    return !!this.item?.call?.data_fine_invio_domande && new Date() > new Date(this.item.call.data_fine_invio_domande);
  }

  get isActive(): boolean {
    const now = new Date();
    return now >= new Date(this.item.call.data_inizio_invio_domande) && now <= new Date(this.item.call.data_fine_invio_domande);
  }

  get isDomandaProvvisoria(): boolean {
    return this.item.isProvvisoria();
  }

  get isDomandaConfermata(): boolean {
    return this.item.isConfermata();
  }

  buttonStyle() {
    return {
      'position': 'absolute',
      'top': '5px',
      'right': '5px'
    };
  }
}
