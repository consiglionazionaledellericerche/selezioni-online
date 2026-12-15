import { ChangeDetectionStrategy, ChangeDetectorRef, Component, HostListener, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TranslateModule } from '@ngx-translate/core';
import { PushNotificationsService } from './push-notifications.service';

/**
 * Avviso in basso nella home per installare l'app (PWA) quando non è installata: pulsante "Installa" dove il browser
 * lo consente (evento beforeinstallprompt), istruzioni "Aggiungi a Home" su iPhone/iPad. Chiuso, non ricompare per
 * 30 giorni in quel browser.
 */
@Component({
  selector: 'app-install-banner',
  standalone: true,
  imports: [CommonModule, TranslateModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (visible) {
      <div class="install-banner shadow" role="region" [attr.aria-label]="'push.install.banner.title' | translate:{ app: ('header.title' | translate) }">
        <img src="icons/icon-96x96.png" alt="" width="48" height="48" class="install-icon">
        <div class="install-text">
          <div class="fw-semibold">{{ 'push.install.banner.title' | translate:{ app: ('header.title' | translate) } }}</div>
          <div class="small">{{ (ios ? 'push.install.ios' : 'push.install.banner.info') | translate }}</div>
        </div>
        <div class="install-actions">
          @if (!ios) {
            <button type="button" class="btn btn-primary btn-sm" (click)="install()">{{ 'push.install.button' | translate }}</button>
          }
          <button type="button" class="btn btn-link btn-sm text-white" (click)="dismiss()">{{ 'push.install.banner.later' | translate }}</button>
        </div>
      </div>
    }
  `,
  styles: [`
    .install-banner {
      position: fixed; left: 50%; bottom: 1rem; transform: translateX(-50%); z-index: 1040;
      width: min(46rem, calc(100vw - 2rem)); display: flex; align-items: center; gap: 1rem; flex-wrap: wrap;
      padding: .85rem 1.1rem; border-radius: 10px; background: #17324d; color: #fff;
    }
    .install-icon { border-radius: 10px; background: #fff; flex: 0 0 auto; }
    .install-text { flex: 1 1 14rem; min-width: 0; }
    .install-actions { display: flex; align-items: center; gap: .5rem; margin-left: auto; }
  `]
})
export class InstallBannerComponent implements OnInit {
  private static readonly KEY = 'install-banner-dismissed';
  private static readonly DAYS = 30;

  public visible = false;
  public ios = false;

  constructor(private service: PushNotificationsService, private changeDetector: ChangeDetectorRef) {}

  ngOnInit(): void {
    this.refresh();
  }

  /** Il browser può proporre l'installazione anche dopo il caricamento della pagina. */
  @HostListener('window:beforeinstallprompt')
  onInstallPrompt(): void {
    setTimeout(() => this.refresh());
  }

  @HostListener('window:appinstalled')
  onInstalled(): void {
    this.visible = false;
    this.changeDetector.markForCheck();
  }

  install(): void {
    this.service.install().then(accepted => {
      if (accepted) {
        this.visible = false;
      }
      this.refresh();
    });
  }

  dismiss(): void {
    try {
      localStorage.setItem(InstallBannerComponent.KEY, String(Date.now()));
    } catch (e) {
      // archiviazione non disponibile (es. navigazione privata): l'avviso si chiude solo per questa visita
    }
    this.visible = false;
    this.changeDetector.markForCheck();
  }

  private refresh(): void {
    this.ios = this.service.needsHomeScreen;
    this.visible = !this.service.standalone && !this.dismissed() && (this.service.canInstall || this.ios);
    this.changeDetector.markForCheck();
  }

  private dismissed(): boolean {
    try {
      const at = Number(localStorage.getItem(InstallBannerComponent.KEY));
      return !!at && Date.now() - at < InstallBannerComponent.DAYS * 24 * 3600 * 1000;
    } catch (e) {
      return false;
    }
  }
}
