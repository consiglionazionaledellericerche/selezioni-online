import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { CapitalizeFirstPipe} from './pipes/capitalizefirst.pipe';
import { FirstLetterPipe } from './pipes/firstletter.pipe';
import { AuthorityIconComponent } from './ui/authority-icon.component';

@NgModule({
  imports: [
    AuthorityIconComponent
  ],
  declarations: [
    // DropdownDirective
    CapitalizeFirstPipe,
    FirstLetterPipe
  ],
  exports: [
    CommonModule,
    // DropdownDirective
    CapitalizeFirstPipe,
    FirstLetterPipe,
    AuthorityIconComponent
  ],
  providers: [
  ]
})
export class SharedModule {}
