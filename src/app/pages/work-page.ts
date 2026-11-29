import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { combineLatest, map } from 'rxjs';

import { Session, WorkKind } from '../core/session';
import { TerminalView } from '../terminal/terminal';
import { WorkView } from '../work/work-view';

/** La pagina di lavoro: un esercizio, un ticket o l'Oracolo a sinistra, il terminale a destra. */
@Component({
  selector: 'ss-work-page',
  imports: [RouterLink, TerminalView, WorkView],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'work-page' },
  templateUrl: './work-page.html',
})
export class WorkPage {
  protected readonly session = inject(Session);
  private readonly route = inject(ActivatedRoute);
  protected readonly kind = toSignal(this.route.data.pipe(map((d) => d['kind'] as WorkKind)), { requireSync: true });
  protected readonly shownList = computed(() => {
    const shown = this.session.rendered();
    return shown ? [shown] : [];
  });

  constructor() {
    combineLatest([this.route.data, this.route.paramMap])
      .pipe(takeUntilDestroyed())
      .subscribe(([data, params]) => void this.session.open(data['kind'], params.get('id'), params.get('step')));
  }
}
