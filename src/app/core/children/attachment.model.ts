import { Document } from '../../common/model/document.model';
import {JsonProperty, JsonObject} from 'json2typescript';

// identificatore diverso da quello di common/model/attachment.model: json2typescript li vuole unici
@JsonObject("ChildrenAttachment")
export class Attachment extends Document {
  @JsonProperty('jconon_protocollo:numero', null, true)
  public numeroProtocollo: string;
  @JsonProperty('jconon_protocollo:data', null, true)
  public dataProtocollo: Date;
  @JsonProperty('jconon_attachment:originalFileName', null, true)
  public originalFileName: string;
  /** PTA (jconon_attachment_pta:document): codice, descrizione e periodo. */
  @JsonProperty('jconon_attachment_pta:codice', null, true)
  public ptaCodice: string;
  @JsonProperty('jconon_attachment_pta:descrizione', null, true)
  public ptaDescrizione: string;
  @JsonProperty('jconon_attachment_pta:inizio', null, true)
  public ptaInizio: any;
  @JsonProperty('jconon_attachment_pta:fine', null, true)
  public ptaFine: any;

  /** Schede anonime senza file (esperienze, dottorato, laurea): dati per un titolo leggibile al posto del nome generato. */
  @JsonProperty('jconon_scheda_anonima:common_contratto_denominazione_ente', null, true)
  public schedaEnte: string = undefined;
  @JsonProperty('jconon_scheda_anonima:common_contratto_data_inizio', null, true)
  public schedaInizio: any = undefined;
  @JsonProperty('jconon_scheda_anonima:common_contratto_data_fine', null, true)
  public schedaFine: any = undefined;
  @JsonProperty('jconon_scheda_anonima:common_contratto_incorso', null, true)
  public schedaInCorso: any = undefined;
  @JsonProperty('jconon_scheda_anonima:dottorato_di_ricerca_denominazione', null, true)
  public dottoratoDenominazione: string = undefined;
  @JsonProperty('jconon_scheda_anonima:dottorato_di_ricerca_universita', null, true)
  public dottoratoUniversita: string = undefined;
  @JsonProperty('jconon_scheda_anonima:dottorato_di_ricerca_titolo_tesi', null, true)
  public dottoratoTesi: string = undefined;
  @JsonProperty('jconon_scheda_anonima:dottorato_di_ricerca_data_conseguimento', null, true)
  public dottoratoData: any = undefined;
  @JsonProperty('jconon_scheda_anonima:tipo_laurea', null, true)
  public laureaTipo: string = undefined;
  @JsonProperty('jconon_scheda_anonima:istituto_laurea', null, true)
  public laureaIstituto: string = undefined;
  @JsonProperty('jconon_scheda_anonima:data_laurea', null, true)
  public laureaData: any = undefined;
  @JsonProperty('jconon_scheda_anonima:common_contratto_descrizione_attivita', null, true)
  public schedaDescrizione: string = undefined;
  @JsonProperty('jconon_scheda_anonima:dottorato_di_ricerca_descrizione_attivita', null, true)
  public dottoratoDescrizione: string = undefined;

  /** Descrizione dell'attività della scheda anonima (esperienza o dottorato). */
  public schedaTesto(): string {
    return this.schedaDescrizione || this.dottoratoDescrizione || undefined;
  }

  /** Titolo della scheda anonima ricavato dai suoi dati (ente, dottorato, laurea); undefined per gli altri documenti. */
  public schedaTitle(): string {
    return this.schedaEnte || this.dottoratoDenominazione || this.dottoratoTesi || this.laureaTipo || undefined;
  }

  /** Riga secondaria della scheda anonima: periodo dell'esperienza oppure università/istituto. */
  public schedaKind(): 'period' | 'dottorato' | 'laurea' | undefined {
    if (this.schedaEnte || this.schedaInizio || this.schedaFine) {
      return 'period';
    }
    if (this.dottoratoDenominazione || this.dottoratoTesi || this.dottoratoUniversita) {
      return 'dottorato';
    }
    if (this.laureaTipo || this.laureaIstituto) {
      return 'laurea';
    }
    return undefined;
  }

  public isInCorso(): boolean {
    return this.schedaInCorso === true || this.schedaInCorso === 'true';
  }

  constructor() {
      super();
      this.numeroProtocollo = undefined;
      this.dataProtocollo = undefined;
      this.originalFileName = undefined;
      this.ptaCodice = undefined;
      this.ptaDescrizione = undefined;
      this.ptaInizio = undefined;
      this.ptaFine = undefined;
  }
}
