import {AfterViewInit, Directive, DoCheck, ElementRef, HostListener, Input, OnDestroy, Optional, Renderer2, Self} from '@angular/core';
import {NgControl} from '@angular/forms';
import {TranslateService} from '@ngx-translate/core';
import {Subscription} from 'rxjs';

/**
 * Conteggio dei caratteri sotto ogni area di testo, aggiornato mentre si scrive e quando il valore
 * arriva dal modulo. Si applica da sola a tutte le textarea dei moduli che importano TagsModule;
 * per escluderne una basta l'attributo noCharCount.
 * Il limite, se c'è, viene da [charCountMax], dall'attributo maxlength o dall'errore del validatore
 * (Validators.maxLength oppure maxlengthNNN di Helpers).
 */
@Directive({
  selector: 'textarea:not([noCharCount])',
  standalone: true
})
export class TextareaCharCountDirective implements AfterViewInit, DoCheck, OnDestroy {

  @Input() charCountMax: number;

  private counter: HTMLElement;
  private lastText: string;
  private langSub: Subscription;

  constructor(private el: ElementRef<HTMLTextAreaElement>,
              private renderer: Renderer2,
              private translate: TranslateService,
              @Optional() @Self() private control: NgControl) {}

  ngAfterViewInit(): void {
    const textarea = this.el.nativeElement;
    this.counter = this.renderer.createElement('div');
    this.renderer.addClass(this.counter, 'form-text');
    this.renderer.addClass(this.counter, 'small');
    this.renderer.addClass(this.counter, 'text-end');
    this.renderer.addClass(this.counter, 'mt-1');
    this.renderer.setAttribute(this.counter, 'aria-live', 'polite');
    this.renderer.insertBefore(textarea.parentNode, this.counter, textarea.nextSibling);
    this.langSub = this.translate.onLangChange.subscribe(() => this.update(true));
    this.update(true);
  }

  /** Valore impostato dal modulo (writeValue, formControlName) senza evento input. */
  ngDoCheck(): void {
    this.update();
  }

  @HostListener('input')
  onInput(): void {
    this.update();
  }

  ngOnDestroy(): void {
    this.langSub?.unsubscribe();
    if (this.counter?.parentNode) {
      this.renderer.removeChild(this.counter.parentNode, this.counter);
    }
  }

  private limit(): number {
    if (this.charCountMax) {
      return this.charCountMax;
    }
    const native = this.el.nativeElement.maxLength;
    if (native && native > 0) {
      return native;
    }
    const errors = this.control?.errors;
    if (errors?.maxlength?.requiredLength) {
      return errors.maxlength.requiredLength;
    }
    const key = errors && Object.keys(errors).find(k => /^maxlength\d+$/.test(k));
    return key ? Number(key.substring('maxlength'.length)) : null;
  }

  private update(force = false): void {
    if (!this.counter) {
      return;
    }
    const length = (this.el.nativeElement.value || '').length;
    const limit = this.limit();
    const text = length + (limit ? ' / ' + limit : '') + ' ' + this.translate.instant('textarea.characters');
    if (!force && text === this.lastText) {
      return;
    }
    this.lastText = text;
    this.counter.textContent = text;
    const over = !!limit && length > limit;
    this.renderer[over ? 'addClass' : 'removeClass'](this.counter, 'text-danger');
    this.renderer[over ? 'addClass' : 'removeClass'](this.counter, 'fw-semibold');
    this.renderer[over ? 'removeClass' : 'addClass'](this.counter, 'text-secondary');
  }
}
