import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';

import { Api, errorMessage } from '../api/api';
import type { OracleCommand, OracleView } from '../api/types';
import { Session } from '../core/session';
import { TerminalService } from '../terminal/terminal.service';

export type CommandState = 'blocked' | 'unavailable' | 'failed' | 'warned' | 'ok';

/** Lo stato di un comando lo decide il codice: scriverebbe (bloccato), manca nella sandbox, uscita ≠ 0, oppure
 *  uscita 0 ma con qualcosa su stderr (in una pipeline l'uscita è quella dell'ultimo comando: `find … | wc -l` dà 0). */
export function commandState(c: OracleCommand): CommandState {
  if (c.blocked) return 'blocked';
  if (c.unavailable) return 'unavailable';
  if (c.exit_code !== 0) return 'failed';
  return c.stderr ? 'warned' : 'ok';
}

/** Il comando per dare un'occhiata a un file di prova (o a una cartella). */
export function lookCommand(path: string): string {
  return path.endsWith('/') ? `du -sh ${path}*` : `head -n 5 ${path}`;
}

/**
 * L'Oracolo: "come faccio a...?" sui file di /srv/oracolo. Il backend cerca nella guida, il modello propone
 * i comandi, il backend li esegue: la pagina mostra comandi, opzioni, output vero e fonte.
 */
@Component({
  selector: 'ss-oracle-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './oracle-panel.html',
})
export class OraclePanel {
  readonly view = input.required<OracleView>();

  private readonly api = inject(Api);
  protected readonly session = inject(Session);
  protected readonly terminal = inject(TerminalService);

  protected readonly question = signal('');
  protected readonly asking = signal(false);
  protected readonly state = commandState;
  protected readonly look = lookCommand;

  /** Invio manda la domanda, Maiusc+Invio va a capo. */
  protected onKey(event: KeyboardEvent): void {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      void this.ask();
    }
  }

  protected async ask(): Promise<void> {
    const question = this.question().trim();
    if (!question || this.asking()) return;
    this.session.error.set('');
    this.asking.set(true);
    try {
      const answer = await this.api.askOracle(question);
      this.session.oracleAnswers.update((answers) => [answer, ...answers]);
      this.question.set('');
    } catch (error) {
      this.session.error.set(errorMessage(error));
    } finally {
      this.asking.set(false);
    }
  }
}
