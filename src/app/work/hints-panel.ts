import { ChangeDetectionStrategy, Component, input, model } from '@angular/core';

import { InlineText } from '../text/inline-text';

/** Gli indizi, uno per volta: chi si esercita non bara con se stesso. Alla fine, le man page utili. */
@Component({
  selector: 'ss-hints-panel',
  imports: [InlineText],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './hints-panel.html',
})
export class HintsPanel {
  readonly hints = input.required<string[]>();
  readonly man = input.required<string[]>();
  readonly shown = model(0);
}
