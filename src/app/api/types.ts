// Le risposte dell'API di sysadmin-shock (src/breakfix/web.py). Scritte a mano: il backend restituisce
// dict[str, Any], quindi l'OpenAPI non le descrive. Se cambia una vista nel backend, va cambiata qui.

export type Difficulty = 'facile' | 'media' | 'difficile';
export type ExerciseKind = 'stato' | 'risposta';

// GET /api/lessons
export interface LessonSummary {
  number: number;
  title: string;
  track: string;
  man: string[];
  tickets: number[];
  exercises: { key: string; title: string; type: ExerciseKind }[];
}

// GET /api/scenarios: niente id né titolo dello scenario, direbbero la causa.
export interface TicketSummary {
  number: number;
  subject: string;
  category: string;
  difficulty: Difficulty;
  lessons: number[];
}

export interface TicketView {
  kind: 'ticket';
  number: number;
  category: string;
  difficulty: Difficulty;
  // usage: come si avvia o si apre il programma, con i comandi tra `backtick`.
  ticket: { sender: string; subject: string; body: string; program: string; user: string; usage: string };
  // Il metodo di un sistemista, uguale per tutti i ticket della stessa macchina: non dice la causa.
  steps: { label: string; command: string }[];
  hints: string[];
  man: string[];
  lessons: { number: number; title: string }[];
}

export interface ExerciseView {
  kind: 'esercizio';
  key: string; // "5.2": lezione 5, esercizio 2
  title: string;
  type: ExerciseKind;
  task: string;
  hints: string[];
  next: string | null;
  lesson: {
    number: number;
    title: string;
    track: string;
    man: string[];
    explanation: string;
    exercises: number;
    tickets: number[];
  };
}

export interface OracleView {
  kind: 'oracolo';
  guide: string;
  license: string;
  files: { path: string; description: string }[];
}

// GET /api/active, POST /api/start/{n}, /api/learn/{key}, /api/oracolo/start
export type ActiveView = TicketView | ExerciseView | OracleView;

// POST /api/check
export interface CheckResult {
  passed: boolean;
  output: string;
}

// GET /api/tutor (la conversazione), POST /api/tutor (l'ultima risposta)
export interface TutorEntry {
  question: string;
  answer: string;
  blocked: boolean; // il guardrail ha sostituito la risposta del modello
}

// GET/POST /api/llm
export interface LlmProvider {
  id: string;
  label: string;
  default_model: string | null;
  models: string[];
  unavailable: string | null;
  destination: string;
}

export interface LlmSettings {
  provider: string;
  model: string | null;
  chosen: boolean;
  base_url: string;
  reasoning_effort: string | null; // null = segue il .env, "" = non inviato
  reasoning_efforts: string[];
  env: { provider: string; model: string | null; base_url: string; reasoning_effort: string };
  destination: string;
  providers: LlmProvider[];
}

export interface LlmRequest {
  provider: string;
  model: string;
  base_url: string;
  reasoning_effort: string | null;
}

// GET/POST /api/fixer
export interface FixerStep {
  command: string;
  blocked: boolean;
  exit_code: number | null;
  output: string;
}

export interface FixerResult {
  passed: boolean;
  check_output: string;
  answer: string | null;
  error: string | null;
  tool_calls: number;
  blocked_by_guardrail: number;
  llm_calls: number;
  tokens: number;
  duration_s: number;
  audit: string;
}

export interface FixerRun {
  status: 'running' | 'done' | 'error';
  steps: FixerStep[];
  result: FixerResult | null;
  error: string | null;
  // Un'esecuzione salvata da breakfix-eval, oppure (live) una lanciata dalla pagina.
  saved: { model: string | null; written_at: string | null } | null;
  live?: { model: string | null; written_at: string | null };
  your_commands?: number | null;
}

// POST /api/oracolo
export interface OracleCommand {
  command: string;
  explanation: string;
  options: { parte: string; significato: string }[];
  blocked: string | null;
  unavailable: string | null;
  exit_code: number | null;
  output: string;
  stderr: boolean;
}

export interface OracleAnswer {
  question: string;
  commands: OracleCommand[];
  source: string;
  source_ok: boolean;
  source_title: string;
  note: string;
  passages: Record<string, string>[];
  model: string;
  duration_s: number;
  error: string | null;
  explanation: string;
  audit: string;
}
