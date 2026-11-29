import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { InlineParts } from './inline-parts';
import { parseInline } from './markdown';

/** Una riga con `comandi`, **grassetto** e *corsivo*: indizi, risposte del tutor. */
@Component({
  selector: 'ss-inline',
  imports: [InlineParts],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './inline-text.html',
})
export class InlineText {
  readonly text = input.required<string>();
  protected readonly parts = computed(() => parseInline(this.text()));
}
