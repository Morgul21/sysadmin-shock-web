import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';

import type { TicketView } from '../api/types';
import { TerminalService } from '../terminal/terminal.service';

// Il metodo di un sistemista, uguale per tutti i ticket: non dice la causa, dice da dove partire.
export const FIRST_STEPS: [label: string, command: string][] = [
  ['Riproduci il problema', 'gestionale'],
  ['Dove sta il comando', 'which gestionale'],
  ['Cosa avvia e con quale utente', 'cat "$(which gestionale)"'],
  ['Le unità dei servizi (dicono dove va il log)', 'ls -l /etc/systemd/system/'],
  ['Processi per memoria occupata', 'ps aux --sort=-rss | head'],
  ['Limite di memoria del container', 'cat /sys/fs/cgroup/memory.max'],
];

/** Il ticket: chi scrive, cosa dice, il contesto dell'helpdesk e i primi passi. */
@Component({
  selector: 'ss-ticket-panel',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './ticket-panel.html',
})
export class TicketPanel {
  readonly view = input.required<TicketView>();
  protected readonly steps = FIRST_STEPS;
  protected readonly terminal = inject(TerminalService);
}
