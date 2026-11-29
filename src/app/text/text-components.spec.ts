import { TestBed } from '@angular/core/testing';

import { fakeTerminal } from '../testing';
import { TerminalService } from '../terminal/terminal.service';
import { InlineText } from './inline-text';
import { MarkdownText } from './markdown-text';

describe('InlineText', () => {
  it('shows the text as written: no spaces added around code', async () => {
    // Angular toglie o comprime gli spazi dei template: il testo visibile deve restare quello dell'indizio.
    const fixture = TestBed.createComponent(InlineText);
    fixture.componentRef.setInput('text', 'Guarda `run.sh`. Poi **prova** `ls -l`, e *verifica*.');
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;

    expect(element.textContent).toBe('Guarda run.sh. Poi prova ls -l, e verifica.');
    expect([...element.querySelectorAll('code')].map((c) => c.textContent)).toEqual(['run.sh', 'ls -l']);
  });
});

describe('MarkdownText', () => {
  it('runs a ```prova command in the terminal', async () => {
    const terminal = fakeTerminal();
    TestBed.configureTestingModule({ providers: [{ provide: TerminalService, useValue: terminal }] });
    const fixture = TestBed.createComponent(MarkdownText);
    fixture.componentRef.setInput('text', '## Prova\nUn paragrafo.\n```prova\nls -l /srv\n```');
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;

    expect(element.querySelector('h3')?.textContent).toBe('Prova');
    element.querySelector('button')!.click();
    expect(terminal.run).toHaveBeenCalledWith('ls -l /srv');
  });
});
