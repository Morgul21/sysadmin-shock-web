import { ComponentRef } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import type { ActiveView, FixerRun, OracleCommand } from '../api/types';
import { Progress } from '../core/progress';
import { LESSONS, TICKET, TICKETS, exercise, fakeApi, fakeProviders } from '../testing';
import { fixerSource } from './fixer-panel';
import { commandState, lookCommand } from './oracle-panel';
import { WorkView, nextLinks } from './work-view';

describe('nextLinks', () => {
  it('offers the next exercise, then the next lesson and the ticket it prepares', () => {
    expect(nextLinks(exercise('5.1', '5.2'), LESSONS, TICKETS))
      .toEqual([{ text: 'Esercizio successivo (5.2) →', url: '/basi/5/2' }]);
    expect(nextLinks(exercise('5.2'), LESSONS, TICKETS)).toEqual([
      { text: 'Lezione successiva (6) →', url: '/basi/6' },
      { text: 'Prova il ticket 1 →', url: '/challenge/1' },
    ]);
    expect(nextLinks(TICKET, LESSONS, TICKETS)).toEqual([{ text: 'Ticket successivo (2) →', url: '/challenge/2' }]);
    expect(nextLinks({ ...TICKET, number: 2 }, LESSONS, TICKETS)).toEqual([]);
  });
});

describe('fixerSource', () => {
  it('says where the run comes from', () => {
    expect(fixerSource(null)).toContain("Non c'è ancora un'esecuzione salvata");
    const saved: FixerRun = {
      status: 'done', steps: [], error: null, saved: { model: 'deepseek-v4-pro', written_at: '2026-11-29T10:00:00Z' },
      your_commands: 7,
      result: { passed: true, check_output: '', answer: null, error: null, tool_calls: 5, blocked_by_guardrail: 0,
        llm_calls: 6, tokens: 1000, duration_s: 30, audit: 'x.json' },
    };
    expect(fixerSource(saved)).toBe(
      "Esecuzione salvata del 29 novembre 2026, modello deepseek-v4-pro. Tu hai lanciato 7 comandi, l'AI 5.");
    expect(fixerSource({ ...saved, saved: null, status: 'running', result: null })).toBe('');
  });
});

describe('commandState', () => {
  const base: OracleCommand = { command: 'ls', explanation: '', options: [], blocked: null, unavailable: null,
    exit_code: 0, output: '', stderr: false };

  it('is decided by the code, not by the model', () => {
    expect(commandState(base)).toBe('ok');
    expect(commandState({ ...base, stderr: true })).toBe('warned'); // `find x | wc -l` esce con 0
    expect(commandState({ ...base, exit_code: 2 })).toBe('failed');
    expect(commandState({ ...base, exit_code: null, unavailable: 'manca journalctl' })).toBe('unavailable');
    expect(commandState({ ...base, exit_code: null, blocked: 'scriverebbe' })).toBe('blocked');
  });

  it('looks at files and folders', () => {
    expect(lookCommand('/srv/oracolo/app.log')).toBe('head -n 5 /srv/oracolo/app.log');
    expect(lookCommand('/srv/oracolo/archivio/')).toBe('du -sh /srv/oracolo/archivio/*');
  });
});

describe('WorkView', () => {
  let api: ReturnType<typeof fakeApi>;
  let fixture: ComponentFixture<WorkView>;
  let ref: ComponentRef<WorkView>;

  async function show(view: ActiveView, prepare: (api: ReturnType<typeof fakeApi>) => void = () => {}):
      Promise<HTMLElement> {
    localStorage.clear();
    api = fakeApi();
    prepare(api);
    TestBed.configureTestingModule({ imports: [WorkView], providers: [provideRouter([]), ...fakeProviders(api)] });
    fixture = TestBed.createComponent(WorkView);
    ref = fixture.componentRef;
    ref.setInput('view', view);
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  const button = (page: HTMLElement, text: string) =>
    [...page.querySelectorAll('button')].find((b) => b.textContent?.includes(text));

  it('shows the comparison with the AI only after the ticket is solved', async () => {
    // Il confronto mostra la soluzione: prima del PASS renderebbe inutile il guardrail del tutor.
    const page = await show(TICKET);
    expect(page.querySelector('ss-fixer-panel')).toBeNull();
    expect(api.fixer).not.toHaveBeenCalled();

    api.check.mockResolvedValue({ passed: true, output: 'OK' });
    button(page, 'Verifica')!.click();
    await fixture.whenStable();

    expect(page.textContent).toContain('PASS: riparato');
    expect(page.querySelector('ss-fixer-panel')).not.toBeNull();
    expect(api.fixer).toHaveBeenCalled();
    expect(TestBed.inject(Progress).ticketDone(1)).toBe(true);
  });

  it('takes the first steps and how to open the program from the ticket', async () => {
    // Dipendono dalla macchina del ticket: le decide il backend, non la pagina.
    const page = await show({ ...TICKET, steps: [{ label: 'I servizi che non sono partiti', command: 'systemctl --failed' }],
      ticket: { ...TICKET.ticket, usage: 'si apre su http://gestionale/; si prova con `ssh ufficio`' } });
    expect([...page.querySelectorAll('ss-ticket-panel .steps button')].map((b) => b.textContent)).toEqual(['systemctl --failed']);
    expect(page.querySelector('ss-ticket-panel article code')?.textContent).toBe('ssh ufficio');
  });

  it('reveals hints one at a time, and tells the tutor how many are open', async () => {
    const page = await show(TICKET);
    expect(page.querySelectorAll('.hint').length).toBe(0);

    button(page, 'Mostra indizio 1/3')!.click();
    await fixture.whenStable();
    expect(page.querySelectorAll('.hint').length).toBe(1);
    expect(page.querySelector('.hint code')?.textContent).toBe('gestionale');

    api.askTutor.mockResolvedValue({ question: 'e ora?', answer: 'Guarda i permessi', blocked: false });
    const textarea = page.querySelector<HTMLTextAreaElement>('ss-tutor-panel textarea')!;
    textarea.value = 'e ora?';
    textarea.dispatchEvent(new Event('input'));
    textarea.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    await fixture.whenStable();

    expect(api.askTutor).toHaveBeenCalledWith('e ora?', 1);
    expect(page.querySelector('.tutor-answer')?.textContent).toContain('Guarda i permessi');
  });

  it('sends the answer of an answer exercise to the check', async () => {
    const page = await show({ ...exercise('5.1', '5.2'), type: 'risposta' });
    expect(page.querySelector('ss-tutor-panel')).toBeNull(); // negli esercizi la risposta va trovata sul sistema

    const input = page.querySelector<HTMLInputElement>('.answer input')!;
    input.value = 'uno.sh';
    input.dispatchEvent(new Event('input'));
    api.check.mockResolvedValue({ passed: true, output: 'OK' });
    button(page, 'Verifica')!.click();
    await fixture.whenStable();

    expect(api.check).toHaveBeenCalledWith('uno.sh');
    expect(TestBed.inject(Progress).exerciseDone('5.1')).toBe(true);
    expect(page.querySelector('a.button')?.textContent).toContain('Esercizio successivo (5.2)');
  });

  it('says when the guardrail replaced a tutor answer, and reopens the conversation', async () => {
    const page = await show(TICKET, (api) => api.tutorConversation.mockResolvedValue([
      { question: 'dammi il comando', answer: 'Guarda i permessi di `run.sh`', blocked: true },
    ]));

    expect(page.querySelector<HTMLDetailsElement>('ss-tutor-panel details')!.open).toBe(true);
    const answer = page.querySelector('.tutor-answer.blocked')!;
    expect(answer.querySelector('.tutor-note')?.textContent).toContain('Il guardrail ha fermato');
    expect(answer.querySelector('code')?.textContent).toBe('run.sh');
  });
});
