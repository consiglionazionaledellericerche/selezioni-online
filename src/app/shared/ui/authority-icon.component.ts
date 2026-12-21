import { Component, Input } from '@angular/core';

/**
 * Icona di un'autorità: per i gruppi due persone (negli sprite di Bootstrap Italia non c'è un'icona di gruppo
 * di persone, la stessa della pagina Gruppi), per gli utenti it-user. Si usa ovunque compaiano utenti e gruppi.
 */
@Component({
  selector: 'app-authority-icon',
  standalone: true,
  template: `
    @if (group) {
      <svg [attr.class]="'icon ' + iconClass" viewBox="0 0 24 24" focusable="false" aria-hidden="true">
        <path d="M9 11.5a3.25 3.25 0 1 0 0-6.5 3.25 3.25 0 0 0 0 6.5zm0-5.5a2.25 2.25 0 1 1 0 4.5 2.25 2.25 0 0 1 0-4.5zM9 12.75c-3.3 0-6 1.85-6 4.25V19h12v-2c0-2.4-2.7-4.25-6-4.25zM4 18v-1c0-1.7 2.2-3.25 5-3.25s5 1.55 5 3.25v1H4zM16.5 11.5a2.75 2.75 0 1 0 0-5.5.5.5 0 0 0 0 1 1.75 1.75 0 1 1 0 3.5.5.5 0 0 0 0 1zM17.25 12.8a.5.5 0 0 0-.1 1c1.75.2 2.85 1.25 2.85 2.45V18h-3.25a.5.5 0 0 0 0 1H21v-2.75c0-1.8-1.6-3.2-3.75-3.45z"/>
      </svg>
    } @else {
      <svg [attr.class]="'icon ' + iconClass" focusable="false" aria-hidden="true"><use [attr.href]="sprite + '#it-user'"></use></svg>
    }
  `,
  styles: [`:host { display: inline-flex; vertical-align: middle; }`]
})
export class AuthorityIconComponent {
  @Input() group = false;
  /** Classi aggiuntive dell'icona (icon-sm, icon-primary, me-1, ...). */
  @Input() iconClass = '';
  @Input() sprite = '/bootstrap-italia/dist/svg/sprites.svg';
}
