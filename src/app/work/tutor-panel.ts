import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';

import { Api, errorMessage } from '../api/api';
import type { TutorEntry } from '../api/types';
import { Session } from '../core/session';
import { InlineText } from '../text/inline-text';

/** Il tutor, solo nei ticket. La conversazione la tiene il server, per sandbox: con un ticket nuovo riparte. */
@Component({
  selector: 'ss-tutor-panel',
  imports: [InlineText],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './tutor-panel.html',
})
export class TutorPanel {
  /** Gli indizi già aperti nella pagina: il tutor non va oltre il prossimo. */
  readonly hintsShown = input(0);

  private readonly api = inject(Api);
  private readonly session = inject(Session);

  protected readonly transcript = signal<TutorEntry[]>([]);
  protected readonly open = signal(false);
  protected readonly question = signal('');
  protected readonly pending = signal<string | null>(null);

  constructor() {
    void this.load();
  }

  private async load(): Promise<void> {
    try {
      const transcript = await this.api.tutorConversation();
      this.transcript.set(transcript);
      this.open.set(transcript.length > 0);
    } catch {
      // senza conversazione il riquadro resta vuoto: la domanda dirà se il tutor non è raggiungibile
    }
  }

  /** Invio manda la domanda, Maiusc+Invio va a capo. */
  protected onKey(event: KeyboardEvent): void {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      void this.ask();
    }
  }

  protected async ask(): Promise<void> {
    const question = this.question().trim();
    if (!question || this.pending() !== null) return;
    this.pending.set(question);
    try {
      const entry = await this.api.askTutor(question, this.hintsShown());
      this.transcript.update((t) => [...t, entry]);
      this.question.set('');
    } catch (error) {
      this.session.error.set(errorMessage(error));
    } finally {
      this.pending.set(null);
    }
  }
}
