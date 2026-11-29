import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';

import { TerminalService } from '../terminal/terminal.service';
import { InlineParts } from './inline-parts';
import { parseMarkdown } from './markdown';

/** Le spiegazioni delle lezioni e i testi degli esercizi. I blocchi ```prova eseguono il comando nel terminale. */
@Component({
  selector: 'ss-markdown',
  imports: [InlineParts],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'prose' },
  templateUrl: './markdown-text.html',
})
export class MarkdownText {
  readonly text = input.required<string>();
  protected readonly blocks = computed(() => parseMarkdown(this.text()));
  protected readonly terminal = inject(TerminalService);
}
