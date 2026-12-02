import { Injectable, inject } from '@angular/core';
import { ActivatedRouteSnapshot, CanActivate, Router, RouterStateSnapshot } from '@angular/router';
import { AuthService } from './auth.service';
import { ManageCallService } from '../core/call/manage-call.service';

/**
 * Pagine riservate agli amministratori e al gruppo CONCORSI (stessa regola del backend, che la verifica comunque
 * a ogni chiamata): chi non ha effettuato l'accesso va al login, chi non è abilitato alla home.
 */
@Injectable({ providedIn: 'root' })
export class ConcorsiGuard implements CanActivate {
  private readonly router = inject(Router);
  private readonly authService = inject(AuthService);

  canActivate(route: ActivatedRouteSnapshot, state: RouterStateSnapshot): boolean {
    if (!this.authService.isAuthenticated()) {
      this.router.navigateByUrl('/auth/signin', { state: { redirect: state.url } });
      return false;
    }
    if (ManageCallService.isConcorsi(this.authService.getUser())) {
      return true;
    }
    this.router.navigateByUrl('/');
    return false;
  }
}
