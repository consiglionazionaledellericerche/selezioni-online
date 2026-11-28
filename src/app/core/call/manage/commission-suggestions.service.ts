import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable, of } from 'rxjs';
import { catchError, map, shareReplay, switchMap } from 'rxjs/operators';
import { ConfigService } from '../../config.service';

/** Copia di riserva di rest/static/json/user-titles.json (cool-jconon), se il backend non risponde. */
const TITLES = ['Avv.', 'Arch.', 'Ing.', 'Dott.', 'Dott.ssa', 'Dott. Ing.', 'Dott.ssa Ing.', 'Prof. Ing.', 'Prof.ssa Ing.',
  'Prof.', 'Prof.ssa', 'Sig.', 'Sig.ra'];

/** Copia di riserva di rest/static/json/user-grades.json (cool-jconon), se il backend non risponde. */
const GRADES = ['Prof. Associato', 'Prof. Ordinario', 'Prof. Emerito', 'Prof. in Quiescenza', 'Prof. a Contratto', 'Direttore',
  'Direttore in Quiescenza', 'Dirigente', 'Dirigente in Quiescenza', 'Dirigente di Ricerca', 'Dirigente Tecnologo',
  'Primo Ricercatore', 'Primo Tecnologo', 'Ricercatore', 'Tecnologo', 'Funzionario Amm. IV', 'Funzionario Amm. V',
  'Collaboratore T.E.R IV', 'Collaboratore T.E.R V', 'Collaboratore T.E.R VI', 'Collaboratore AMM. V', 'Collaboratore AMM. VI',
  'Collaboratore AMM. VII', 'Operatore Tecnico VI', 'Operatore Tecnico VII', 'Operatore Tecnico VIII', 'Operatore AMM. VII',
  'Operatore AMM. VIII'];

/**
 * Suggerimenti (non vincolanti) per appellativo e qualifica dei commissari: gli stessi elenchi del vecchio frontend,
 * letti una volta sola dal backend.
 */
@Injectable({ providedIn: 'root' })
export class CommissionSuggestionsService {
  private titles$: Observable<string[]>;
  private grades$: Observable<string[]>;

  constructor(private http: HttpClient, private configService: ConfigService) {}

  /** Appellativi (Dott., Prof.ssa, …). */
  titles(): Observable<string[]> {
    return this.titles$ = this.titles$ || this.load('user-titles.json', TITLES);
  }

  /** Qualifiche (Prof. Associato, Primo Ricercatore, …). */
  grades(): Observable<string[]> {
    return this.grades$ = this.grades$ || this.load('user-grades.json', GRADES);
  }

  private load(file: string, fallback: string[]): Observable<string[]> {
    return this.configService.getGateway().pipe(
      switchMap(gateway => this.http.get<string[]>(gateway + '/rest/static/json/' + file)),
      map(list => Array.isArray(list) && list.length ? list : fallback),
      catchError(() => of(fallback)),
      shareReplay(1)
    );
  }
}
