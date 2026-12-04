import { ManageDocumentComponent } from '../../../core/document/manage-document.component';
import { Component, ElementRef, Input, TemplateRef, ViewChild } from '@angular/core';
import { ModalRef, ModalService } from '../../modal/modal.service';

@Component({
  standalone: false,
  selector: 'app-show-children-modal',
  template: `
    
    <button *ngIf="variant === 'icon'" type="button" class="btn btn-outline-primary btn-sm btn-action" (click)="openModal(template)" [itTooltip]="'attach' | translate">
      <svg class="icon icon-sm icon-primary"><use href="/bootstrap-italia/dist/svg/sprites.svg#it-clip"></use></svg>
      <span class="visually-hidden">{{ 'attach' | translate }}</span>
    </button>
    <a *ngIf="variant === 'link'" href="javascript:void(0)" class="action-link" (click)="openModal(template)">
      <svg class="icon icon-sm icon-primary me-2"><use href="/bootstrap-italia/dist/svg/sprites.svg#it-clip"></use></svg>{{ (linkLabel || 'attach') | translate }}
    </a>

    <ng-template #template let-modal>
      <div class="modal-header">
        <h2 class="modal-title h5 no_toc">{{modal_title}}</h2>
        <button #close type="button" class="btn-close" aria-label="Close" (click)="modalRef.hide()">
          <svg class="icon"><use href="/bootstrap-italia/dist/svg/sprites.svg#it-close"></use></svg>
        </button>
      </div>
      <div class="modal-body">
         <!-- caricamento di nuovi allegati (es. integrazioni a una domanda inviata, per RdP e gruppo CONCORSI) -->
         <div *ngIf="uploadTypes?.length" class="d-flex flex-wrap align-items-end gap-2 mb-3 pb-3 border-bottom">
           <div class="select-wrapper flex-grow-1">
             <label for="children-upload-type">{{ 'application.integration.type' | translate }}</label>
             <select id="children-upload-type" [(ngModel)]="uploadType">
               <option *ngFor="let type of uploadTypes" [ngValue]="type.key">{{ type.label | translate }}</option>
             </select>
           </div>
           <button type="button" class="btn btn-primary btn-sm" [disabled]="!uploadType" (click)="uploadDocument()">
             <svg class="icon icon-sm icon-white me-1"><use href="/bootstrap-italia/dist/svg/sprites.svg#it-upload"></use></svg>
             {{ 'application.integration.upload' | translate }}
           </button>
         </div>
         <children-list #childrenList *ngIf="!reloading" [show_date]="show_date" [parentId]="parentId" [typeId]="typeId" [queryName]="queryName" [loadAll]="true"></children-list>
      </div>
      <div class="modal-footer">
        <button type="button" class="btn btn-outline-primary" (click)="modalRef.hide()">{{'close' | translate}}</button>
      </div>
    </ng-template>
  `
})
export class ShowChildrenModalComponent {
  /** 'icon' = pulsante quadrato con sola icona; 'link' = voce di elenco con icona e testo. */
  @Input() variant: 'icon' | 'link' = 'icon';
  @Input() linkLabel: string;


  @Input() parentId;  
  @Input() buttonClass = 'text-dark p-1';
  @Input() label;
  @Input() value;
  @Input() typeId;
  @Input() queryName;
  @Input() modal_title;
  @Input() show_date = 'false';
  /** Tipi di documento caricabili dalla finestra (chiave del tipo CMIS ed etichetta); vuoto: solo consultazione. */
  @Input() uploadTypes: { key: string, label: string }[];
  /** Aspect e proprietà dei documenti caricati. */
  @Input() uploadAspect: string[] = [];
  @Input() uploadProperties: { [key: string]: any };
  @ViewChild('close', {static: true}) close: ElementRef;
  modalRef: ModalRef;
  public uploadType: string;
  public reloading = false;

  constructor(private modalService: ModalService) {}

  /** Carica un documento del tipo scelto nella cartella e ricarica l'elenco. */
  uploadDocument() {
    const ref = this.modalService.show(ManageDocumentComponent, {
      initialState: { parentId: this.parentId, typeId: this.uploadType, upload: true, monoWarning: false,
        aspect: this.uploadAspect || [], properties: this.uploadProperties }, class: 'modal-lg'
    });
    ref.content.event.subscribe(() => {
      this.reloading = true;
      setTimeout(() => this.reloading = false);
    });
  }
 
  openModal(template: TemplateRef<any>) {
    this.uploadType = this.uploadTypes && this.uploadTypes.length ? this.uploadTypes[0].key : null;
    this.modalRef = this.modalService.show(template, Object.assign({}, { class: 'modal-xl' }));      
    return false;
  }

}
