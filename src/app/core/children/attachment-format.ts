import { Attachment } from './attachment.model';

/** Presentazione di un allegato (icona, formato, firma, versione) condivisa dagli elenchi di documenti. */
export class AttachmentFormat {

  private static mime(item: Attachment): string {
    return String((item as any).contentStreamMimeType || '').toLowerCase();
  }

  static signed(item: Attachment): boolean {
    return /\.p7m$/i.test(String(item.name || '')) || AttachmentFormat.mime(item).includes('pkcs7');
  }

  /** Icona del formato del file (sprite Bootstrap Italia). */
  static icon(item: Attachment): string {
    const mime = AttachmentFormat.mime(item);
    if (AttachmentFormat.signed(item)) { return 'it-file-signed'; }
    if (mime.includes('pdf')) { return 'it-file-pdf'; }
    if (mime.includes('word') || mime.includes('opendocument.text')) { return 'it-file-docx'; }
    if (mime.includes('sheet') || mime.includes('excel') || mime.includes('csv')) { return 'it-file-xlsx'; }
    if (mime.includes('zip') || mime.includes('compressed')) { return 'it-file-compressed'; }
    if (mime.startsWith('image/')) { return 'it-file-image'; }
    return 'it-file';
  }

  static iconClass(item: Attachment): string {
    const icon = AttachmentFormat.icon(item);
    return icon === 'it-file-pdf' || icon === 'it-file-signed' ? 'icon-pdf'
      : icon === 'it-file-docx' ? 'icon-doc' : icon === 'it-file-xlsx' ? 'icon-sheet' : 'icon-other';
  }

  /** Formato del file (estensione o tipo MIME). */
  static format(item: Attachment): string {
    const name = String(item.name || '');
    const ext = name.includes('.') ? name.split('.').pop() : '';
    return (ext || AttachmentFormat.mime(item).split('/').pop() || '').toUpperCase();
  }

  static version(item: Attachment): string {
    const label = (item as any).versionLabel;
    return label && label !== '1.0' ? label : '';
  }

  /** Il documento ha un file (altrimenti ha solo un link esterno). */
  static hasContent(item: Attachment): boolean {
    return Number((item as any).contentStreamLength) > 0;
  }

  static validDate(value: any): boolean {
    return !!value && !isNaN(new Date(value).getTime());
  }
}
