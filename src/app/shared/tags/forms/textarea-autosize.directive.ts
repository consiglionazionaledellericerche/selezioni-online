import {AfterViewInit, Directive, DoCheck, ElementRef, HostListener, NgZone, OnDestroy} from '@angular/core';

/**
 * L'area di testo cresce con il contenuto, senza barra di scorrimento interna: il testo si legge tutto,
 * anche nelle domande inviate (campi in sola lettura).
 * L'altezza si ricalcola quando si scrive, quando il valore cambia dal modulo e quando l'area diventa visibile
 * o cambia larghezza (sezioni a schede, finestre, ridimensionamento della pagina).
 */
@Directive({
  selector: 'textarea[appAutosize]',
  standalone: true
})
export class TextareaAutosizeDirective implements AfterViewInit, DoCheck, OnDestroy {

  private observer: ResizeObserver;
  private lastValue: string;
  private lastWidth = 0;

  constructor(private el: ElementRef<HTMLTextAreaElement>, private zone: NgZone) {}

  ngAfterViewInit(): void {
    const textarea = this.el.nativeElement;
    textarea.style.overflowY = 'hidden';
    this.resize();
    if (typeof ResizeObserver !== 'undefined') {
      this.zone.runOutsideAngular(() => {
        this.observer = new ResizeObserver(entries => {
          const width = entries[0]?.contentRect?.width || 0;
          // solo i cambi di larghezza (comparsa della scheda, pagina ridimensionata): l'altezza la decide resize()
          if (width !== this.lastWidth) {
            this.lastWidth = width;
            this.resize();
          }
        });
        this.observer.observe(textarea);
      });
    }
  }

  /** Valore impostato dal modulo (writeValue, formControlName) senza evento input. */
  ngDoCheck(): void {
    const value = this.el.nativeElement.value;
    if (value !== this.lastValue) {
      this.resize();
    }
  }

  @HostListener('input')
  onInput(): void {
    this.resize();
  }

  ngOnDestroy(): void {
    this.observer?.disconnect();
  }

  resize(): void {
    const textarea = this.el.nativeElement;
    this.lastValue = textarea.value;
    // nascosta (scheda non attiva): si ricalcola quando diventa visibile
    if (!textarea.offsetParent && textarea.getClientRects().length === 0) {
      return;
    }
    const style = getComputedStyle(textarea);
    const borders = parseFloat(style.borderTopWidth) + parseFloat(style.borderBottomWidth);
    textarea.style.height = 'auto';
    textarea.style.height = (textarea.scrollHeight + borders) + 'px';
  }
}
