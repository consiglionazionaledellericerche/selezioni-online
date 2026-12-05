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
