import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { Api, errorMessage } from '../api/api';
import type { ActiveView, CheckResult, ExerciseView, LessonSummary, TicketSummary } from '../api/types';
import { Progress } from '../core/progress';
import { Session } from '../core/session';
import { ExercisePanel } from './exercise-panel';
import { FixerPanel } from './fixer-panel';
import { HintsPanel } from './hints-panel';
import { OraclePanel } from './oracle-panel';
import { TicketPanel } from './ticket-panel';
import { TutorPanel } from './tutor-panel';

export interface NextLink {
  text: string;
  url: string;
}

/** Dopo un esercizio riuscito: il successivo, o a fine lezione la lezione dopo e il ticket collegato. */
export function nextLinks(view: ActiveView, lessons: LessonSummary[], tickets: TicketSummary[]): NextLink[] {
  if (view.kind === 'ticket') {
    const next = tickets.find((t) => t.number === view.number + 1);
    return next ? [{ text: `Ticket successivo (${next.number}) →`, url: `/challenge/${next.number}` }] : [];
  }
  if (view.kind !== 'esercizio') return [];
  const lesson = view.lesson;
  if (view.next) {
    return [{ text: `Esercizio successivo (${view.next}) →`, url: `/basi/${lesson.number}/${view.next.split('.')[1]}` }];
  }
  const links: NextLink[] = [];
  const following = lessons.find((l) => l.number > lesson.number);
  if (following) links.push({ text: `Lezione successiva (${following.number}) →`, url: `/basi/${following.number}` });
  if (lesson.tickets.length) {
    links.push({ text: `Prova il ticket ${lesson.tickets[0]} →`, url: `/challenge/${lesson.tickets[0]}` });
  }
  return links;
}

/**
 * Quello che si vede di un ticket, un esercizio o l'Oracolo, con indizi, tutor, verifica e fixer.
 * Viene ricreata a ogni render (vedi WorkPage): lo stato qui dentro vale per una visita.
 */
@Component({
  selector: 'ss-work-view',
  imports: [RouterLink, ExercisePanel, FixerPanel, HintsPanel, OraclePanel, TicketPanel, TutorPanel],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './work-view.html',
})
export class WorkView {
  readonly view = input.required<ActiveView>();

  private readonly api = inject(Api);
  private readonly session = inject(Session);
  private readonly progress = inject(Progress);

  protected readonly hintsShown = signal(0);
  protected readonly answer = signal('');
  protected readonly checking = signal(false);
  protected readonly verdict = signal<CheckResult | null>(null);
  protected readonly next = signal<NextLink[]>([]);
  /** Cresce a ogni ticket risolto: il fixer ricarica il confronto (con il conto dei tuoi comandi aggiornato). */
  protected readonly solvedChecks = signal(0);

  protected readonly ticket = computed(() => { const v = this.view(); return v.kind === 'ticket' ? v : null; });
  protected readonly exercise = computed(() => { const v = this.view(); return v.kind === 'esercizio' ? v : null; });
  protected readonly oracle = computed(() => { const v = this.view(); return v.kind === 'oracolo' ? v : null; });
  protected readonly man = computed(() => this.ticket()?.man ?? this.exercise()?.lesson.man ?? []);
  protected readonly hints = computed(() => this.ticket()?.hints ?? this.exercise()?.hints ?? []);
  /** "Confronta con l'AI" mostra la soluzione: compare solo a ticket risolto. */
  protected readonly solved = computed(() => {
    const ticket = this.ticket();
    return ticket !== null && this.progress.ticketDone(ticket.number);
  });

  protected async check(): Promise<void> {
    if (this.checking()) return;
    this.checking.set(true);
    try {
      const view = this.view();
      const exercise: ExerciseView | null = this.exercise();
      const result = await this.api.check(exercise?.type === 'risposta' ? this.answer() : undefined);
      this.verdict.set(result);
      if (result.passed) {
        if (exercise) this.progress.markExercise(exercise.key);
        else if (view.kind === 'ticket') {
          this.progress.markTicket(view.number);
          this.solvedChecks.update((n) => n + 1);
        }
        this.next.set(nextLinks(view, this.session.lessons(), this.session.tickets()));
      }
    } catch (error) {
      this.session.error.set(errorMessage(error));
    } finally {
      this.checking.set(false);
    }
  }

  /** "Rilancia l'AI": la sandbox riparte rotta, il verdetto di prima non vale più. */
  protected fixerStarted(): void {
    this.verdict.set(null);
  }
}
