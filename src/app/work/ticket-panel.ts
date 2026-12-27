import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';

import type { TicketView } from '../api/types';
import { TerminalService } from '../terminal/terminal.service';
import { InlineText } from '../text/inline-text';

/** Il ticket: chi scrive, cosa dice, il contesto dell'helpdesk e i primi passi. */
@Component({
  selector: 'ss-ticket-panel',
  imports: [InlineText, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './ticket-panel.html',
})
export class TicketPanel {
  readonly view = input.required<TicketView>();
  protected readonly terminal = inject(TerminalService);
}
