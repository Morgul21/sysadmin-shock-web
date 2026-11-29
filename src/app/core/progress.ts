import { Injectable, signal } from '@angular/core';

export const PROGRESS_KEY = 'breakfix.progress';

export interface ProgressData {
  exercises: string[]; // chiavi degli esercizi superati ("5.2")
  tickets: number[]; // numeri dei ticket risolti
}

/** Legge il progresso salvato; con dati mancanti o rovinati riparte da zero. */
export function parseProgress(raw: string | null): ProgressData {
  try {
    const saved = JSON.parse(raw ?? 'null') ?? {};
    return {
      exercises: Array.isArray(saved.exercises) ? saved.exercises : [],
      tickets: Array.isArray(saved.tickets) ? saved.tickets : [],
    };
  } catch {
    return { exercises: [], tickets: [] };
  }
}

/**
 * Esercizi superati e ticket risolti: nel browser, per chi usa questa macchina. Stessa chiave e stesso
 * formato della UI di sysadmin-shock, così il progresso fatto lì vale anche qui (se l'origine è la stessa).
 */
@Injectable({ providedIn: 'root' })
export class Progress {
  private readonly data = signal<ProgressData>(parseProgress(this.read()));

  exerciseDone(key: string): boolean {
    return this.data().exercises.includes(key);
  }

  ticketDone(number: number): boolean {
    return this.data().tickets.includes(number);
  }

  markExercise(key: string): void {
    if (this.exerciseDone(key)) return;
    this.update({ ...this.data(), exercises: [...this.data().exercises, key] });
  }

  markTicket(number: number): void {
    if (this.ticketDone(number)) return;
    this.update({ ...this.data(), tickets: [...this.data().tickets, number] });
  }

  private update(next: ProgressData): void {
    this.data.set(next);
    try {
      localStorage.setItem(PROGRESS_KEY, JSON.stringify(next));
    } catch {
      // senza storage il progresso vale solo fino al prossimo caricamento
    }
  }

  private read(): string | null {
    try {
      return localStorage.getItem(PROGRESS_KEY);
    } catch {
      return null;
    }
  }
}
