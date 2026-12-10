import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { CapitalizeFirstPipe} from './pipes/capitalizefirst.pipe';
import { FirstLetterPipe } from './pipes/firstletter.pipe';

@NgModule({
  declarations: [
    // DropdownDirective
    CapitalizeFirstPipe,
    FirstLetterPipe
  ],
  exports: [
    CommonModule,
    // DropdownDirective
    CapitalizeFirstPipe,
    FirstLetterPipe
  ],
  providers: [
  ]
})
export class SharedModule {}
