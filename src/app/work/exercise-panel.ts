import { ChangeDetectionStrategy, Component, computed, inject, input, model, output, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';

import type { ExerciseView } from '../api/types';
import { Progress } from '../core/progress';
import { Session } from '../core/session';
import { TRACKS } from '../pages/map-page';
import { MarkdownText } from '../text/markdown-text';

/** Un esercizio con la sua lezione: spiegazione, selettore degli esercizi, testo e risposta. */
@Component({
  selector: 'ss-exercise-panel',
  imports: [RouterLink, MarkdownText],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './exercise-panel.html',
})
export class ExercisePanel {
  readonly view = input.required<ExerciseView>();
  readonly answer = model('');
  readonly submitted = output<void>();

  private readonly session = inject(Session);
  protected readonly progress = inject(Progress);

  /** Gli esercizi della lezione, dall'elenco delle lezioni (la vista ne dice solo il numero). */
  protected readonly exercises = computed(() =>
    this.session.lessons().find((l) => l.number === this.view().lesson.number)?.exercises ?? []);

  protected readonly meta = computed(() => {
    const lesson = this.view().lesson;
    const prepares = lesson.tickets.length
      ? ` · prepara ${lesson.tickets.length > 1 ? 'ai ticket' : 'al ticket'} ${lesson.tickets.join(', ')}` : '';
    return `${TRACKS[lesson.track] ?? lesson.track}${prepares}`;
  });

  /** Aperta finché non hai superato nessun esercizio della lezione. Si decide all'apertura: superare un
   *  esercizio non la chiude sotto gli occhi. */
  protected readonly explanationOpen = computed(() => {
    const exercises = this.exercises();
    return untracked(() => !exercises.some((e) => this.progress.exerciseDone(e.key)));
  });
}
