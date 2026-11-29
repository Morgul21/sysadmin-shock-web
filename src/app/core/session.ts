import { Injectable, inject, signal } from '@angular/core';
import { Router } from '@angular/router';

import { Api, errorMessage } from '../api/api';
import type { ActiveView, LessonSummary, OracleAnswer, TicketSummary } from '../api/types';
import { TerminalService } from '../terminal/terminal.service';
import { Progress } from './progress';

export type WorkKind = 'basi' | 'challenge' | 'oracolo';

/** Una vista mostrata nella pagina di lavoro. L'id cambia a ogni render: indizi aperti, verdetto,
 *  tutor e fixer ripartono da capo, come nella UI di sysadmin-shock. */
export interface Rendered {
  id: number;
  view: ActiveView;
}

/** L'indirizzo di quello che è attivo: /challenge/3, /basi/5/2, /oracolo. */
export function urlOf(view: ActiveView): string {
  switch (view.kind) {
    case 'ticket':
      return `/challenge/${view.number}`;
    case 'esercizio':
      return `/basi/${view.lesson.number}/${view.key.split('.')[1]}`;
    case 'oracolo':
      return '/oracolo';
  }
}

/** L'indirizzo chiesto dal router, nella stessa forma di urlOf. */
export function requestedUrl(kind: WorkKind, id: string | null, step: string | null): string {
  if (kind === 'oracolo') return '/oracolo';
  return `/${kind}/${id}${kind === 'basi' && step ? `/${step}` : ''}`;
}

/**
 * Lo stato dell'app: lezioni e ticket, cosa è attivo nella sandbox (ce n'è una sola) e cosa mostra la
 * pagina. La sandbox riparte solo se l'esercizio o il ticket chiesto non è già quello attivo: ricaricando
 * la pagina si resta dove si era, senza perdere quello che si è fatto nel terminale.
 */
@Injectable({ providedIn: 'root' })
export class Session {
  private readonly api = inject(Api);
  private readonly router = inject(Router);
  private readonly terminal = inject(TerminalService);
  private readonly progress = inject(Progress);

  readonly lessons = signal<LessonSummary[]>([]);
  readonly tickets = signal<TicketSummary[]>([]);
  /** Quello che è attivo nella sandbox: un ticket, un esercizio o l'Oracolo. */
  readonly current = signal<ActiveView | null>(null);
  /** Quello che mostra la pagina di lavoro: null durante l'avvio di una sandbox o sulla mappa. */
  readonly rendered = signal<Rendered | null>(null);
  readonly loading = signal(false);
  readonly error = signal('');
  /** Le risposte dell'Oracolo in questa visita, dalla più recente. */
  readonly oracleAnswers = signal<OracleAnswer[]>([]);

  private busy = false;
  private renderId = 0;

  /** All'avvio dell'app, prima del router. */
  async init(): Promise<void> {
    try {
      const [lessons, tickets, current] = await Promise.all([this.api.lessons(), this.api.scenarios(), this.api.active()]);
      this.lessons.set(lessons);
      this.tickets.set(tickets);
      this.current.set(current);
      if (current) this.terminal.connect(); // pagina ricaricata con un ticket o un esercizio già avviato
    } catch (error) {
      this.error.set(`Server non raggiungibile: ${errorMessage(error)}`);
    }
  }

  showMap(): void {
    this.rendered.set(null);
    this.error.set('');
  }

  /** La pagina di lavoro chiede un ticket, un esercizio o l'Oracolo (dal suo indirizzo). */
  async open(kind: WorkKind, id: string | null, step: string | null): Promise<void> {
    const shown = this.rendered();
    // È l'indirizzo che render() ha appena sistemato (es. /basi/5 -> /basi/5/1): è già sulla pagina.
    if (shown && urlOf(shown.view) === requestedUrl(kind, id, step)) return;
    this.error.set('');
    if (kind === 'oracolo') return this.openOracle();
    if (kind === 'basi') return this.openLesson(Number(id), step);
    return this.openTicket(Number(id));
  }

  private async openLesson(number: number, step: string | null): Promise<void> {
    const lesson = this.lessons().find((l) => l.number === number);
    if (!lesson) return void this.router.navigateByUrl('/basi');
    const key = step ? `${number}.${step}` : null;
    const current = this.current();
    if (current?.kind === 'esercizio' && current.lesson.number === number && (!key || key === current.key)) {
      return this.render(current);
    }
    // Senza un esercizio indicato, il primo non ancora superato.
    const target = key ?? (lesson.exercises.find((e) => !this.progress.exerciseDone(e.key)) ?? lesson.exercises[0]).key;
    await this.start(() => this.api.startExercise(target));
  }

  private async openTicket(number: number): Promise<void> {
    if (!this.tickets().some((t) => t.number === number)) return void this.router.navigateByUrl('/challenge');
    const current = this.current();
    if (current?.kind === 'ticket' && current.number === number) return this.render(current);
    await this.start(() => this.api.startTicket(number));
  }

  private async openOracle(): Promise<void> {
    const current = this.current();
    if (current?.kind === 'oracolo') return this.render(current);
    await this.start(() => this.api.startOracle());
  }

  /** Sandbox nuova (il backend la ricrea), poi la vista e una shell nuova. */
  private async start(request: () => Promise<ActiveView>): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    this.rendered.set(null);
    this.loading.set(true);
    try {
      this.render(await request());
      this.terminal.connect(); // il container è nuovo: la vecchia shell non esiste più
    } catch (error) {
      this.error.set(errorMessage(error));
    } finally {
      this.busy = false;
      this.loading.set(false);
    }
  }

  private render(view: ActiveView): void {
    this.current.set(view);
    this.rendered.set({ id: ++this.renderId, view });
    // L'indirizzo segue quello che è attivo (es. il primo esercizio scelto in automatico). Dopo la
    // navigazione in corso, non dentro: render() può essere chiamata mentre il router attiva la pagina.
    const url = urlOf(view);
    if (this.router.url !== url) void Promise.resolve().then(() => this.router.navigateByUrl(url, { replaceUrl: true }));
  }
}
