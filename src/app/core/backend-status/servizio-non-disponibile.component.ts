import {Component, computed, inject, OnDestroy, OnInit, signal} from '@angular/core';
import {HttpClient, HttpContext, HttpErrorResponse} from '@angular/common/http';
import {TranslateModule} from '@ngx-translate/core';
import {Subscription, timer} from 'rxjs';
import {environment} from '../../../environments/environment';
import {ConfigService} from '../config.service';
import {BACKEND_PING, BackendStatusService} from './backend-status.service';

/** Pagina di cortesia mostrata quando il backend non risponde; riprova da sola e riporta alla pagina di partenza. */
@Component({
  selector: 'app-servizio-non-disponibile',
  standalone: true,
  imports: [TranslateModule],
  template: `
    <div class="container my-5">
      <div class="row justify-content-center">
        <div class="col-12 col-md-10 col-lg-8">
          <div class="snd-card" role="alert" aria-live="polite">
            <div class="snd-icon" aria-hidden="true">
              <svg class="icon icon-lg"><use href="/bootstrap-italia/dist/svg/sprites.svg#it-plug"></use></svg>
            </div>
            <h1 class="h3 snd-title">{{ 'backend_unavailable.title' | translate }}</h1>
            <p class="snd-text">{{ 'backend_unavailable.text' | translate:{ app: ('header.title' | translate) } }}</p>
            <p class="snd-text">
              @if (checking()) {
                <span>{{ 'backend_unavailable.checking' | translate }}</span>
              } @else {
                <span [innerHTML]="'backend_unavailable.next' | translate:{ seconds: secondi() }"></span>
              }
            </p>
            <div class="snd-actions">
              <button type="button" class="btn btn-primary" (click)="retry()" [disabled]="checking()">
                <svg class="icon icon-sm icon-white me-1" aria-hidden="true"><use href="/bootstrap-italia/dist/svg/sprites.svg#it-refresh"></use></svg>
                {{ 'backend_unavailable.retry' | translate }}
              </button>
            </div>
            @if (tentativi() > 0 && !checking()) {
              <p class="snd-hint">{{ 'backend_unavailable.hint' | translate }}</p>
            }
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .snd-card { text-align: center; padding: 2.5rem 1.5rem; border-radius: 8px; background: #fff;
      box-shadow: 0 4px 18px rgba(0, 0, 0, .08); border-top: 4px solid var(--bs-primary, #0066cc); }
    .snd-icon { display: inline-flex; align-items: center; justify-content: center; width: 4.5rem; height: 4.5rem;
      border-radius: 50%; background: #e6f0fa; margin-bottom: 1rem; }
    .snd-icon .icon { fill: var(--bs-primary, #0066cc); }
    .snd-title { color: #17324d; margin-bottom: 1rem; }
    .snd-text { color: #455b71; max-width: 36rem; margin: 0 auto .75rem; }
    .snd-actions { margin-top: 1.25rem; }
    .snd-hint { margin-top: 1rem; font-size: .9rem; color: #5c6f82; }
  `]
})
export class ServizioNonDisponibileComponent implements OnInit, OnDestroy {

  private static readonly INTERVALLO_SECONDI = 20;

  private readonly http = inject(HttpClient);
  private readonly status = inject(BackendStatusService);

  readonly checking = signal(false);
  readonly tentativi = signal(0);
  private readonly prossimo = signal(ServizioNonDisponibileComponent.INTERVALLO_SECONDI);
  readonly secondi = computed(() => Math.max(0, this.prossimo()));

  private countdown: Subscription;

  ngOnInit(): void {
    this.status.markUnavailable();
    this.countdown = timer(1000, 1000).subscribe(() => {
      if (this.checking()) {
        return;
      }
      this.prossimo.update(v => v - 1);
      if (this.prossimo() <= 0) {
        this.retry();
      }
    });
  }

  ngOnDestroy(): void {
    this.countdown?.unsubscribe();
  }

  retry(): void {
    this.checking.set(true);
    const context = new HttpContext().set(BACKEND_PING, true);
    this.http.get(environment.apiUrl + ConfigService.API_BASE + ConfigService.URL_CACHE, {context}).subscribe({
      next: () => this.riprendi(),
      error: (error: HttpErrorResponse) => {
        if (BackendStatusService.isDown(error)) {
          this.checking.set(false);
          this.tentativi.update(v => v + 1);
          this.prossimo.set(ServizioNonDisponibileComponent.INTERVALLO_SECONDI);
        } else {
          // il backend ha risposto (anche con un errore): è di nuovo disponibile
          this.riprendi();
        }
      }
    });
  }

  private riprendi(): void {
    this.status.markAvailable();
    const url = this.status.returnUrl || '/';
    this.status.returnUrl = '/';
    // ricarica completa: menu, utente, traduzioni del server e permessi vengono ricalcolati da capo
    window.location.assign(url);
  }
}
