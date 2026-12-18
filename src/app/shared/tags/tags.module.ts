import { ItUploadDragDropComponent } from 'design-angular-kit';
import { SortControlComponent } from '../ui/sort-control.component';
import { CallProrogationsComponent } from '../../core/call/shared/call-prorogations.component';
import { MultiSelectComponent } from '../ui/multi-select.component';
import { AutocompleteComponent } from '../ui/autocomplete.component';
import { SegmentedComponent } from '../ui/segmented.component';
import { ItDropdownModule, ItPopoverDirective, ItTooltipDirective } from 'design-angular-kit';
import { AccordionComponent, AccordionGroupComponent } from '../../shared/ui/accordion.component';
import {NgModule} from '@angular/core';
import {CommonModule} from '@angular/common';

import {SharedModule} from '../shared.module';
import { QuillEditorComponent } from 'ngx-quill';

import {ShowTextComponent} from './show/show-text.component';
import {ShowTextModalComponent} from './show/show-text-modal.component';
import {ShowChildrenModalComponent} from './show/show-children-modal.component';
import {LayoutTitleComponent} from './layout/layout-title.component';
import {RouterModule} from '@angular/router';
import {ShowLayoutComponent} from './show/show-layout.component';
import {ShowMetadataComponent} from './show/show-metadata.component';
import {ShowAffixComponent} from './show/show-affix.component';

import {EditMetdataComponent} from './wizard/edit-metadata.component';

import {AdMetadata} from './show/ad-metadata.directive';

import {ListLayoutComponent} from './list/list-layout.component';
import {GridLayoutComponent} from './list/grid-layout.component';

import {FormLayoutComponent} from './forms/form-layout.component';
import {FormTemplateTextComponent} from './forms/form-template-text.component';
import {FormTemplateToggleComponent} from './forms/form-template-toggle.component';
import {FormTemplateTextAreaComponent} from './forms/form-template-textarea.component';
import {TextareaAutosizeDirective} from './forms/textarea-autosize.directive';
import {TextareaCharCountDirective} from './forms/textarea-char-count.directive';
import {FormTemplateDatepickerComponent} from './forms/form-template-datepicker.component';
import {FormTemplateCKEditorComponent} from './forms/form-template-ckeditor.component';

import {ButtonNewComponent} from './buttons/button-new.component';
import {ButtonCsvComponent} from './buttons/button-csv.component';
import {ButtonSaveComponent} from './buttons/button-save.component';
import {ButtonCancelComponent} from './buttons/button-cancel.component';
import {ButtonBackComponent} from './buttons/button-back.component';
import {ButtonsLayoutComponent} from './buttons/buttons-layout.component';

import {FormsModule, ReactiveFormsModule} from '@angular/forms';
import { ModalService } from '../modal/modal.service';


import {ListItemCallComponent} from './list/list-item-call.component';
import {ListItemApplicationComponent} from './list/list-item-application.component';
import {ListItemDocumentComponent} from './list/list-item-document.component';
import {ButtonCrudComponent} from './buttons/button-crud.component';
import {ButtonDeleteComponent} from './buttons/button-delete.component';
import {ButtonConfirmComponent} from './buttons/button-confirm.component';
import {ListHeaderLayoutComponent} from './list/list-header-layout.component';
import {EditHeaderLayoutComponent} from './layout/layout-edit-header.component';
import {FormTemplateCheckboxComponent} from './forms/form-template-checkbox.component';
import {ShowEnumComponent} from './show/show-enum.component';
import {FormTemplateSelectModelComponent} from './forms/form-template-select-model.component';
import {FormTemplateButtonEventComponent} from './forms/form-template-button-event.component';
import {ListPaginationComponent} from './list/list-pagination.component';
import {TableItemComponent} from './table/table-item.component';
import {WizardComponent} from './wizard/wizard.component';
import {WizardItemComponent} from './wizard/wizard-item.component';
import {WizardItemContentComponent} from './wizard/wizard-item-content.component';
import {ModalConfirmComponent} from './wizard/modal-confirm.component';
import {ModalInfoComponent} from './wizard/modal-info.component';

import {FormValidationErrorLayoutComponent} from './forms/form-validation-error-layout.component';
import {ShowMultiComponent} from './show/show-multi.component';
import {LayoutBreadcrumbsComponent} from './layout/layout-breadcrumbs.component';
import {LayoutLegendComponent} from './layout/layout-legend.component';
import {LayoutWaitComponent} from './layout/layout-wait.component';
import {AttachmentComponent} from './attachments/attachment.component';
import {AttachmentListComponent} from './attachments/attachment-list.component';
import {ShowColorComponent} from './show/show-color.component';
import {ShowBooleanComponent} from './show/show-boolean.component';

import {ChildrenListComponent} from '../../core/children/children-list.component';
import { PtaCallsComponent } from '../../core/library/pta-calls.component';
import {CallActionsComponent} from './list/call-actions.component';
import {ChildrenService} from '../../core/children//children.service';

// import ngx-translate and the http loader
import {TranslateCompiler, TranslateLoader, TranslateModule} from '@ngx-translate/core';
import {HttpClient} from '@angular/common/http';
import { CustomTranslationCompiler } from '../../common/helpers/translation-compiler';
import { ConfigService } from '../../core/config.service';

@NgModule({
    declarations: [
        // Layout
        LayoutTitleComponent,
        LayoutBreadcrumbsComponent,
        LayoutLegendComponent,
        LayoutWaitComponent,
        // Form
        FormLayoutComponent,
        FormValidationErrorLayoutComponent,
        FormTemplateTextComponent,
        FormTemplateToggleComponent,
        FormTemplateTextAreaComponent,
        FormTemplateCheckboxComponent,
        FormTemplateDatepickerComponent,
        FormTemplateSelectModelComponent,
        FormTemplateButtonEventComponent,
        FormTemplateCKEditorComponent,
        // Buttons
        ButtonsLayoutComponent,
        ButtonNewComponent,
        ButtonCsvComponent,
        ButtonSaveComponent,
        ButtonCancelComponent,
        ButtonBackComponent,
        ButtonCrudComponent,
        ButtonDeleteComponent,
        ButtonConfirmComponent,
        // Show
        AdMetadata,
        ShowLayoutComponent,
        ShowMetadataComponent,
        ShowAffixComponent,
        ShowEnumComponent,
        ShowTextComponent,
        ShowTextModalComponent,
        ShowChildrenModalComponent,
        ShowMultiComponent,
        ShowColorComponent,
        ShowBooleanComponent,
        // List
        ListLayoutComponent,
        GridLayoutComponent,
        ListHeaderLayoutComponent,
        ListItemCallComponent,
        ListItemApplicationComponent,
        ListItemDocumentComponent,
        ListPaginationComponent,
        TableItemComponent,
        ChildrenListComponent,
        CallActionsComponent,
        // Edit
        EditHeaderLayoutComponent,
        EditMetdataComponent,
        // Wizard
        WizardComponent,
        WizardItemComponent,
        WizardItemContentComponent,
        ModalConfirmComponent,
        ModalInfoComponent,
        // Attachement
        AttachmentComponent,
        AttachmentListComponent,
    ],
    imports: [
        TextareaAutosizeDirective,
        TextareaCharCountDirective,
        PtaCallsComponent,
        ItDropdownModule,
        ItPopoverDirective,
        ItTooltipDirective,
        AccordionComponent,
        AccordionGroupComponent,
        SegmentedComponent,
        AutocompleteComponent,
        MultiSelectComponent,
        ItUploadDragDropComponent,
        SortControlComponent,
        CallProrogationsComponent,
        SharedModule,
        FormsModule,
        ReactiveFormsModule,
        CommonModule,
        RouterModule,
        QuillEditorComponent,
        TranslateModule,
    ],
    exports: [
        TextareaAutosizeDirective,
        TextareaCharCountDirective,
        ItDropdownModule,
        ItPopoverDirective,
        ItTooltipDirective,
        AccordionComponent,
        AccordionGroupComponent,
        SegmentedComponent,
        AutocompleteComponent,
        MultiSelectComponent,
        SortControlComponent,
        CallProrogationsComponent,
        // Layout
        LayoutTitleComponent,
        LayoutBreadcrumbsComponent,
        LayoutLegendComponent,
        LayoutWaitComponent,
        // Form
        FormTemplateTextComponent,
        FormTemplateToggleComponent,
        FormTemplateTextAreaComponent,
        FormTemplateCheckboxComponent,
        FormTemplateDatepickerComponent,
        FormTemplateSelectModelComponent,
        FormTemplateButtonEventComponent,
        FormValidationErrorLayoutComponent,
        FormTemplateCKEditorComponent,
        // Buttons
        ButtonsLayoutComponent,
        ButtonNewComponent,
        ButtonCsvComponent,
        ButtonSaveComponent,
        ButtonCancelComponent,
        ButtonBackComponent,
        ButtonCrudComponent,
        ButtonDeleteComponent,
        ButtonConfirmComponent,
        // Show
        ShowEnumComponent,
        ShowTextComponent,
        ShowTextModalComponent,
        ShowChildrenModalComponent,
        ShowMetadataComponent,
        ShowAffixComponent,
        ShowMultiComponent,
        ShowColorComponent,
        ShowBooleanComponent,
        AdMetadata,
        // List
        ListLayoutComponent,
        GridLayoutComponent,
        ListHeaderLayoutComponent,
        ListItemCallComponent,
        ListItemApplicationComponent,
        ListItemDocumentComponent,
        ListPaginationComponent,
        TableItemComponent,
        ChildrenListComponent,
        CallActionsComponent,
        // Edit
        EditHeaderLayoutComponent,
        EditMetdataComponent,
        // Wizard
        WizardComponent,
        WizardItemComponent,
        WizardItemContentComponent,
        ModalConfirmComponent,
        ModalInfoComponent,
        // Attachment
        AttachmentComponent,
        AttachmentListComponent,
    ],
    providers: [
        ModalService,
        ChildrenService
        //   I18n
        //   // {provide: NgbDatepickerI18n, useClass: CustomDatepickerI18n},
        //   // {provide: NgbDateParserFormatter, useClass: NgbDateItParserFormatter}
    ]
})
export class TagsModule {}


// required for AOT compilation
export function CustomHttpLoaderFactory(http: HttpClient) {
  return new ConfigService(http);
}