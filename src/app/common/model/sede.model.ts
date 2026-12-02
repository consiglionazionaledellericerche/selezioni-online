
export class Sede {
    public id: string;
    public sedeId: string;
    public label: string;
    public citta: string;
    public descrizione: string;
    

    constructor(sedeId: string, label: string, citta: string, descrizione: string) {
        this.sedeId = sedeId;
        this.label = label;
        this.id = sedeId;
        this.citta = Sede.clean(citta);
        this.descrizione = Sede.clean(descrizione);
    }

    /**
     * Valore vuoto se assente: alcune sedi non hanno la città (sede di lavoro) e il servizio la restituisce
     * come null o come testo "undefined"/"null", che non deve finire nel bando.
     */
    private static clean(value: string): string {
        if (value === undefined || value === null) {
            return '';
        }
        const text = String(value).trim();
        return text === 'undefined' || text === 'null' ? '' : text;
    }

    public getId() : string {
        return this.id;
    }

    public getLabel() : string {
        return this.label;
    }

    public getObjectId() : string {
        return this.sedeId;
    }
}
