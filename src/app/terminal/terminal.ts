import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterNextRender, inject, viewChild } from '@angular/core';

import { TerminalService } from './terminal.service';

/** Il posto del terminale nella pagina di lavoro, con l'avviso quando la sessione si chiude. */
@Component({
  selector: 'ss-terminal',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'console' },
  templateUrl: './terminal.html',
})
export class TerminalView {
  protected readonly terminal = inject(TerminalService);
  private readonly slot = viewChild.required<ElementRef<HTMLElement>>('slot');
  private readonly destroyRef = inject(DestroyRef);

  constructor() {
    afterNextRender(() => {
      const slot = this.slot().nativeElement;
      this.terminal.attach(slot);
      const observer = new ResizeObserver(() => this.terminal.fit());
      observer.observe(slot);
      this.destroyRef.onDestroy(() => {
        observer.disconnect();
        this.terminal.detach(slot);
      });
    });
  }
}
