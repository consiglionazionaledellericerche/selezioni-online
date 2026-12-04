import {Component, HostListener, OnInit} from '@angular/core';
import {NavigationEnd, NavigationStart, Router} from '@angular/router';
import {Location, PopStateEvent} from '@angular/common';
import { TranslateService } from '@ngx-translate/core';
import { HttpClient } from '@angular/common/http';

@Component({
  standalone: false,
  selector: 'app-root',
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.css'],
})
export class AppComponent implements OnInit {

  private lastPoppedUrl: string;
  private yScrollStack: number[] = [];


  constructor(private router: Router,
              private location: Location,
              protected httpClient: HttpClient,
              public translate: TranslateService) {
    translate.addLangs(['it', 'en']);
    translate.getLangs().forEach((lang: string) => {
      translate.reloadLang(lang).subscribe((res) => {
        httpClient.get<any>('assets/i18n/custom_' + lang + '.json').subscribe((data) => {
          if (data) {
            translate.setTranslation(lang, data, true);
          }
        });
      });
    });
  }

  /**
   * Pannelli dei filtri fissi (.filters-sticky): se sono più alti dello schermo non hanno una barra propria ma scorrono
   * con la pagina finché non se ne vede il fondo, poi restano fermi (top negativo); se entrano nello schermo restano
   * fissi sotto l'intestazione.
   */
  @HostListener('window:scroll')
  @HostListener('window:resize')
  @HostListener('document:click')
  @HostListener('document:keyup')
  stickFilters() {
    if (typeof window === 'undefined' || !window.matchMedia('(min-width: 992px)').matches) {
      return;
    }
    const header = 72, bottom = 16;
    document.querySelectorAll<HTMLElement>('.filters-sticky').forEach(element => {
      const top = Math.min(header, window.innerHeight - element.offsetHeight - bottom);
      element.style.top = top + 'px';
    });
  }

  ngOnInit() {

    this.location.subscribe((ev: PopStateEvent) => {
      this.lastPoppedUrl = ev.url;
    });

    this.router.events.subscribe((ev: any) => {
      if (ev instanceof NavigationStart) {
        if (ev.url !== this.lastPoppedUrl) {
          this.yScrollStack.push(window.scrollY);
        }
      } else if (ev instanceof NavigationEnd) {
        if (ev.url === this.lastPoppedUrl) {
          this.lastPoppedUrl = undefined;
          window.scrollTo(0, this.yScrollStack.pop());
        } else {
          window.scrollTo(0, 0);
        }
      }
    });

  }

}
