import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import { Inline } from './markdown';

/** Pezzi di riga già letti da parseInline: testo, `codice`, grassetto, corsivo. Ogni pezzo è un elemento:
 *  un testo nudo dentro il blocco si porterebbe dietro gli spazi del template (`run.sh .`). */
@Component({
  selector: 'ss-inline-parts',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './inline-parts.html',
})
export class InlineParts {
  readonly parts = input.required<Inline[]>();
}
