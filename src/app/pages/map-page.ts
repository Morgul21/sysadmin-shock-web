import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { map } from 'rxjs';

import type { Difficulty, LessonSummary } from '../api/types';
import { Progress } from '../core/progress';
import { Session } from '../core/session';

export const TRACKS: Record<string, string> = {
  orientarsi: 'Orientarsi',
  permessi: 'Permessi',
  'processi e memoria': 'Processi e memoria',
  'servizi e rete': 'Servizi e rete',
};
const LEVELS: Record<Difficulty, string> = { facile: 'Facili', media: 'Medie', difficile: 'Difficili' };

const INTRO = {
  basi: 'Lezioni brevi, una per gruppo di comandi, ognuna con esercizi verificati.',
  challenge: 'Esempi di ticket da risolvere. Il colore indica la difficoltà.',
};

/** I comandi di una lezione: le sue man page di sezione 1 (comandi utente) e 8 (amministrazione). */
export function lessonCommands(lesson: Pick<LessonSummary, 'man'>): string[] {
  return lesson.man.filter((m) => /\((1p?|8)\)$/.test(m)).map((m) => m.replace(/\(.*\)$/, ''));
}

/** Le mappe: le lezioni delle basi e i ticket delle challenge, come box collegate da frecce. */
@Component({
  selector: 'ss-map-page',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'map-page' },
  templateUrl: './map-page.html',
})
export class MapPage {
  protected readonly session = inject(Session);
  protected readonly progress = inject(Progress);
  protected readonly kind = toSignal(inject(ActivatedRoute).data.pipe(map((d) => d['kind'] as 'basi' | 'challenge')),
    { requireSync: true });
  protected readonly intro = computed(() => INTRO[this.kind()]);
  protected readonly commands = lessonCommands;

  protected readonly tracks = computed(() => Object.entries(TRACKS)
    .map(([track, name]) => ({ name, lessons: this.session.lessons().filter((l) => l.track === track) }))
    .filter((t) => t.lessons.length));

  protected readonly levels = computed(() => (Object.entries(LEVELS) as [Difficulty, string][])
    .map(([level, name]) => ({ level, name, tickets: this.session.tickets().filter((t) => t.difficulty === level) }))
    .filter((l) => l.tickets.length));

  constructor() {
    this.session.showMap();
  }

  protected doneCount(lesson: LessonSummary): number {
    return lesson.exercises.filter((e) => this.progress.exerciseDone(e.key)).length;
  }
}
