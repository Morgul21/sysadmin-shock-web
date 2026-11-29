import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, input, output, signal, untracked }
  from '@angular/core';

import { Api, errorMessage } from '../api/api';
import type { FixerResult, FixerRun } from '../api/types';
import { Session } from '../core/session';
import { TerminalService } from '../terminal/terminal.service';

export const FIXER_POLL_MS = 1500;

export const nCommands = (n: number) => `${n} comand${n === 1 ? 'o' : 'i'}`;

/** Da dove viene quello che si vede: un'esecuzione salvata (con il confronto dei comandi) o nessuna. */
export function fixerSource(run: FixerRun | null): string {
  if (!run) return "Non c'è ancora un'esecuzione salvata per questo ticket (le crea breakfix-eval): puoi lanciare l'AI adesso.";
  if (!run.saved) {
    // Un'esecuzione appena fatta con "Rilancia l'AI": si salva solo se è riuscita.
    if (run.status !== 'done' || !run.live?.written_at || !run.result) return '';
    const when = new Date(run.live.written_at).toLocaleString('it-IT',
      { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    const kept = run.result.passed ? 'salvata' : 'non riuscita, quindi non salvata';
    return `Esecuzione del ${when}, modello ${run.live.model}: ${kept}.`;
  }
  const date = run.saved.written_at
    ? new Date(run.saved.written_at).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' })
    : 'data sconosciuta';
  const compare = run.your_commands && run.result
    ? ` Tu hai lanciato ${nCommands(run.your_commands)}, l'AI ${run.result.tool_calls}.` : '';
  return `Esecuzione salvata del ${date}, modello ${run.saved.model}.${compare}`;
}

/** I numeri di una prova: comandi, chiamate, token, durata e dove sta il registro completo. */
export function fixerSummary(result: FixerResult): string {
  const blocked = result.blocked_by_guardrail ? `, ${result.blocked_by_guardrail} bloccati dal guardrail` : '';
  return `${result.tool_calls} comandi${blocked} · ${result.llm_calls} chiamate al modello · ${result.tokens} token · ` +
    `${result.duration_s} s · registro completo: .breakfix/audit/${result.audit}` +
    (result.error ? ` · l'AI si è fermata a metà: ${result.error}` : '');
}

/**
 * "Confronta con l'AI": come ha risolto il ticket il fixer. Mostra la soluzione, quindi la pagina lo
 * mette solo dopo che il ticket è risolto. Di solito è l'ultima esecuzione salvata (subito, senza toccare
 * la sandbox); da lì si può rilanciare il fixer dal vivo, e la pagina ne segue i comandi.
 */
@Component({
  selector: 'ss-fixer-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './fixer-panel.html',
})
export class FixerPanel {
  /** Cambia a ogni ticket risolto: si ricarica il confronto, se l'AI non sta lavorando. */
  readonly refresh = input(0);
  /** La sandbox riparte rotta da capo: il verdetto di prima non vale più. */
  readonly started = output<void>();

  private readonly api = inject(Api);
  private readonly session = inject(Session);
  private readonly terminal = inject(TerminalService);

  protected readonly run = signal<FixerRun | null>(null);
  protected readonly open = signal(false);
  protected readonly starting = signal(false);
  protected readonly running = computed(() => this.run()?.status === 'running');
  protected readonly source = computed(() => fixerSource(this.run()));
  protected readonly result = computed(() => {
    const run = this.run();
    return run?.status === 'done' ? run.result : null;
  });
  protected readonly summary = fixerSummary;
  protected readonly nCommands = nCommands;
  protected readonly answerText = (answer: string) => `Cosa dice di aver fatto l'AI:\n\n${answer}`;

  private timer: ReturnType<typeof setTimeout> | undefined;
  private polling = false;
  private destroyed = false;

  constructor() {
    effect(() => {
      this.refresh();
      untracked(() => { if (!this.polling) void this.load(); });
    });
    inject(DestroyRef).onDestroy(() => {
      this.destroyed = true;
      this.stopPolling();
    });
  }

  private async load(): Promise<void> {
    try {
      const run = await this.api.fixer();
      if (this.destroyed) return;
      this.run.set(run);
      if (run && !run.saved) this.open.set(true); // un'esecuzione dal vivo, in corso o appena finita
      if (run?.status === 'running') this.poll();
    } catch {
      this.run.set(null);
    }
  }

  private stopPolling(): void {
    clearTimeout(this.timer);
    this.timer = undefined;
    this.polling = false;
  }

  private poll(): void {
    this.stopPolling();
    if (this.destroyed) return;
    this.polling = true;
    this.timer = setTimeout(async () => {
      try {
        const run = await this.api.fixer();
        if (this.destroyed) return;
        this.run.set(run);
        if (run?.status === 'running') return this.poll();
        this.stopPolling();
        this.terminal.connect(); // la sandbox è nuova: il terminale si riapre sulla macchina lasciata dall'AI
      } catch (error) {
        if (this.destroyed) return;
        this.session.error.set(errorMessage(error));
        this.poll();
      }
    }, FIXER_POLL_MS);
  }

  protected async start(): Promise<void> {
    if (!confirm("La sandbox riparte rotta da capo e l'AI prova a ripararla da sola. " +
      "Quello che hai fatto nel terminale si perde. Procedo?")) return;
    this.session.error.set('');
    this.started.emit();
    this.starting.set(true);
    try {
      this.run.set(await this.api.startFixer());
      this.poll();
    } catch (error) {
      this.session.error.set(errorMessage(error));
    } finally {
      this.starting.set(false);
    }
  }
}
