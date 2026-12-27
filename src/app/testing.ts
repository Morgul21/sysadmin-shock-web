// Dati e finti servizi per i test: niente backend, niente websocket, niente xterm.
import { Provider } from '@angular/core';

import { Api } from './api/api';
import type { ExerciseView, LessonSummary, LlmSettings, TicketSummary, TicketView } from './api/types';
import { TerminalService } from './terminal/terminal.service';

export const LESSONS: LessonSummary[] = [
  {
    number: 5, title: 'Leggere i permessi con ls, stat e id', track: 'permessi', man: ['ls(1)', 'stat(1)', 'acl(5)'],
    tickets: [1], exercises: [
      { key: '5.1', title: 'Chi può leggere', type: 'risposta' },
      { key: '5.2', title: 'Chi può scrivere', type: 'stato' },
    ],
  },
  { number: 6, title: 'Cambiare i permessi con chmod', track: 'permessi', man: ['chmod(1)'], tickets: [],
    exercises: [{ key: '6.1', title: 'Un bit', type: 'stato' }] },
];

export const TICKETS: TicketSummary[] = [
  { number: 1, subject: 'Il gestionale non si apre', category: 'permessi', difficulty: 'facile', lessons: [5, 6] },
  { number: 2, subject: 'Il gestionale è lento', category: 'memoria', difficulty: 'media', lessons: [] },
];

export const TICKET: TicketView = {
  kind: 'ticket', number: 1, category: 'permessi', difficulty: 'facile',
  ticket: { sender: 'Giulia', subject: 'Il gestionale non si apre', body: 'Permission denied', program: 'gestionale',
    user: 'app', usage: 'si avvia con il comando `gestionale`' },
  steps: [{ label: 'Riproduci il problema', command: 'gestionale' }],
  hints: ['Lancia `gestionale`', 'Guarda i permessi', 'Manca un bit'],
  man: ['chmod(1)'],
  lessons: [{ number: 5, title: 'Leggere i permessi' }],
};

export function exercise(key: string, next: string | null = null): ExerciseView {
  return {
    kind: 'esercizio', key, title: `Esercizio ${key}`, type: 'stato', task: 'Fai qualcosa', hints: ['Un indizio'], next,
    lesson: { number: Number(key.split('.')[0]), title: 'Leggere i permessi', track: 'permessi', man: ['ls(1)'],
      explanation: '## Spiegazione\nTesto', exercises: 2, tickets: [1] },
  };
}

export const LLM: LlmSettings = {
  provider: 'ollama', model: 'breakfix-qwen3-8b', chosen: false, base_url: 'http://localhost:11434/v1',
  reasoning_effort: null, reasoning_efforts: ['none', 'low', 'high'],
  env: { provider: 'ollama', model: 'breakfix-qwen3-8b', base_url: 'http://localhost:11434/v1', reasoning_effort: 'none' },
  destination: 'al modello locale, sul PC',
  providers: [
    { id: 'ollama', label: 'Ollama o vLLM', default_model: 'breakfix-qwen3-8b', models: ['breakfix-qwen3-8b'],
      unavailable: null, destination: 'al modello locale, sul PC (porta 11434)' },
    { id: 'deepseek', label: 'DeepSeek', default_model: 'deepseek-flash', models: ['deepseek-flash'],
      unavailable: 'manca DEEPSEEK_API_KEY nel .env',
      destination: 'al provider cloud DeepSeek, con server in Cina: domanda e comandi escono dal PC' },
  ],
};

export type FakeApi = { [K in keyof Api]: ReturnType<typeof vi.fn> };

/** Un'Api finta: ogni metodo è un vi.fn che risponde con quello che serve a una pagina vuota. */
export function fakeApi(): FakeApi {
  return {
    lessons: vi.fn(async () => LESSONS),
    scenarios: vi.fn(async () => TICKETS),
    active: vi.fn(async () => null),
    startTicket: vi.fn(async (n: number) => ({ ...TICKET, number: n })),
    startExercise: vi.fn(async (key: string) => exercise(key)),
    startOracle: vi.fn(async () => ({ kind: 'oracolo', guide: 'Debian Reference', license: 'GPL-2+', files: [] })),
    check: vi.fn(async () => ({ passed: false, output: 'FAIL' })),
    tutorConversation: vi.fn(async () => []),
    askTutor: vi.fn(),
    llm: vi.fn(async () => LLM),
    chooseLlm: vi.fn(async () => LLM),
    fixer: vi.fn(async () => null),
    startFixer: vi.fn(),
    askOracle: vi.fn(),
  };
}

export function fakeTerminal() {
  return { connect: vi.fn(), run: vi.fn(), attach: vi.fn(), detach: vi.fn(), fit: vi.fn(), closed: () => false };
}

export function fakeProviders(api: FakeApi, terminal = fakeTerminal()): Provider[] {
  return [{ provide: Api, useValue: api }, { provide: TerminalService, useValue: terminal }];
}
