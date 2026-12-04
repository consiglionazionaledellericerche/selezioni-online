import { AbstractControl, FormGroup } from '@angular/forms';
import { Subscription } from 'rxjs';

/** Valore vuoto adatto al controllo: elenco vuoto per le scelte multiple, altrimenti null. */
export function emptyValue(control: AbstractControl): any {
  return Array.isArray(control.value) ? [] : null;
}

/** Valore già vuoto (null, stringa vuota, elenco vuoto): non serve ripulirlo né segnare il form come modificato. */
export function isEmptyValue(value: any): boolean {
  return value === null || value === undefined || value === '' || (Array.isArray(value) && !value.length);
}

/**
 * Quando un interruttore nasconde dei campi (es. "Bando multiplo" spento) ne ripulisce il valore, così un dato
 * non più visibile non resta salvato. Si attiva solo ai cambi del controllo, non al primo caricamento.
 *
 * @param form form che contiene i controlli
 * @param trigger nome del controllo (interruttore) da cui dipendono i campi
 * @param fields nomi dei controlli che scompaiono
 * @param visible funzione che dice se, con il valore attuale, i campi sono visibili
 */
export function clearWhenHidden(form: FormGroup, trigger: string, fields: string[], visible: (value: any) => boolean): Subscription {
  const control = form.get(trigger);
  if (!control) {
    return Subscription.EMPTY;
  }
  // i controlli rilanciano valueChanges anche senza cambi (es. updateValueAndValidity all'inizializzazione):
  // si ripulisce solo quando i campi passano davvero da visibili a nascosti, altrimenti il form risulterebbe
  // modificato appena aperta la sezione
  let shown = visible(control.value);
  return control.valueChanges.subscribe(value => {
    const now = visible(value);
    const hidden = shown && !now;
    shown = now;
    if (!hidden) {
      return;
    }
    fields.map(name => form.get(name)).filter(field => !!field && !isEmptyValue(field.value)).forEach(field => {
      field.setValue(emptyValue(field));
      field.markAsDirty();
    });
  });
}
