import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import type {
  ActiveView, CheckResult, ExerciseView, FixerRun, LessonSummary, LlmRequest, LlmSettings, OracleAnswer, OracleView,
  TicketSummary, TicketView, TutorEntry,
} from './types';

/** Il messaggio da mostrare per un errore dell'API: il `detail` di FastAPI, se c'è. */
export function errorMessage(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    const detail = error.error?.detail;
    if (typeof detail === 'string') return detail;
    // Gli errori di validazione di FastAPI (422): una lista di {loc, msg}.
    if (Array.isArray(detail)) return detail.map((d) => d?.msg ?? String(d)).join('; ');
    // status 0: il server non risponde (spento, o il proxy non lo trova).
    return error.status === 0 ? 'server non raggiungibile' : error.statusText || `errore ${error.status}`;
  }
  return error instanceof Error ? error.message : String(error);
}

/**
 * L'API di sysadmin-shock. I percorsi sono relativi: la pagina e l'API devono stare sulla stessa origine,
 * perché il backend rifiuta POST e websocket con un Origin diverso dal suo Host (web.py, same_origin).
 * In sviluppo ci pensa il proxy di `ng serve` (proxy.conf.json), in container nginx.
 */
@Injectable({ providedIn: 'root' })
export class Api {
  private readonly http = inject(HttpClient);

  private get<T>(path: string): Promise<T> {
    return firstValueFrom(this.http.get<T>(path));
  }

  private post<T>(path: string, body: unknown = {}): Promise<T> {
    return firstValueFrom(this.http.post<T>(path, body));
  }

  lessons(): Promise<LessonSummary[]> {
    return this.get('/api/lessons');
  }

  scenarios(): Promise<TicketSummary[]> {
    return this.get('/api/scenarios');
  }

  active(): Promise<ActiveView | null> {
    return this.get('/api/active');
  }

  startTicket(number: number): Promise<TicketView> {
    return this.post(`/api/start/${number}`);
  }

  startExercise(key: string): Promise<ExerciseView> {
    return this.post(`/api/learn/${encodeURIComponent(key)}`);
  }

  startOracle(): Promise<OracleView> {
    return this.post('/api/oracolo/start');
  }

  check(answer?: string): Promise<CheckResult> {
    return this.post('/api/check', answer === undefined ? {} : { answer });
  }

  tutorConversation(): Promise<TutorEntry[]> {
    return this.get('/api/tutor');
  }

  askTutor(question: string, hintsShown: number): Promise<TutorEntry> {
    return this.post('/api/tutor', { question, hints_shown: hintsShown });
  }

  llm(): Promise<LlmSettings> {
    return this.get('/api/llm');
  }

  chooseLlm(request: LlmRequest): Promise<LlmSettings> {
    return this.post('/api/llm', request);
  }

  fixer(): Promise<FixerRun | null> {
    return this.get('/api/fixer');
  }

  startFixer(): Promise<FixerRun> {
    return this.post('/api/fixer');
  }

  askOracle(question: string): Promise<OracleAnswer> {
    return this.post('/api/oracolo', { question });
  }
}
