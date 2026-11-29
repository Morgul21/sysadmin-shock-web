import { ChangeDetectionStrategy, Component, ElementRef, computed, inject, signal } from '@angular/core';

import { Api, errorMessage } from '../api/api';
import type { LlmSettings } from '../api/types';

/** "env" segue il .env (null all'API), "" non lo invia, gli altri sono il valore di reasoning_effort. */
const FOLLOW_ENV = 'env';

/** La riga del riepilogo: provider, modello, ragionamento (solo Ollama/vLLM) e da dove viene la scelta. */
export function llmSummary(llm: LlmSettings): string {
  const label = llm.providers.find((p) => p.id === llm.provider)?.label ?? llm.provider;
  // Per Ollama/vLLM anche il ragionamento: cambia molto i tempi (qwen3:8b su CPU: 5 s o 30 s).
  const effort = llm.reasoning_effort ?? llm.env?.reasoning_effort ?? '';
  const reasoning = llm.provider === 'ollama' ? `, ragionamento ${effort || 'non inviato'}` : '';
  return `${label}, ${llm.model || 'modello non indicato'}${reasoning}` + (llm.chosen ? ' (scelto qui)' : ' (dal .env)');
}

/**
 * Il modello di tutor, Oracolo e fixer, nella barra in alto: la scelta vale per tutto il backend, non per
 * una pagina. Qui si scelgono provider, modello e (per Ollama/vLLM) server e ragionamento, mai la API key:
 * quella resta nel .env del backend e non passa dalla pagina.
 */
@Component({
  selector: 'ss-llm-menu',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'llm-menu',
    '(document:click)': 'closeOutside($event)',
    '(document:keydown.escape)': 'open.set(false)',
  },
  templateUrl: './llm-menu.html',
})
export class LlmMenu {
  private readonly api = inject(Api);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly settings = signal<LlmSettings | null>(null);
  protected readonly open = signal(false);
  protected readonly error = signal('');
  protected readonly provider = signal('');
  protected readonly model = signal('');
  protected readonly modelPlaceholder = signal('');
  protected readonly url = signal('');
  protected readonly effort = signal(FOLLOW_ENV);
  protected readonly saving = signal(false);
  // Il modello scritto nel campo mentre è aperto l'elenco dei suggerimenti (vedi openModels).
  private previousModel = '';
  private previousPlaceholder = '';

  protected readonly summary = computed(() => {
    const llm = this.settings();
    return llm ? llmSummary(llm) : '';
  });
  protected readonly selected = computed(() => this.settings()?.providers.find((p) => p.id === this.provider()));
  // Server e ragionamento si scelgono solo per Ollama/vLLM: i provider cloud hanno i loro.
  protected readonly ollama = computed(() => this.provider() === 'ollama');
  protected readonly effortOptions = computed(() => {
    const llm = this.settings();
    const envEffort = llm?.env?.reasoning_effort;
    return [
      { value: FOLLOW_ENV, label: `come nel .env (${envEffort || 'non inviato'})` },
      { value: '', label: 'non inviato (decide il modello)' },
      ...(llm?.reasoning_efforts ?? []).map((e) => ({ value: e, label: e })),
    ];
  });

  constructor() {
    void this.load();
  }

  private async load(): Promise<void> {
    try {
      this.apply(await this.api.llm());
    } catch {
      // senza impostazioni il menu non compare: il tutor dirà se manca il modello
    }
  }

  /** Aprendo il menu si rileggono le impostazioni: i modelli del server Ollama/vLLM possono essere cambiati. */
  protected toggled(open: boolean): void {
    if (open && !this.open()) {
      this.error.set('');
      void this.load();
    }
    this.open.set(open);
  }

  protected closeOutside(event: Event): void {
    if (this.open() && !this.host.nativeElement.contains(event.target as Node)) this.open.set(false);
  }

  private apply(llm: LlmSettings): void {
    this.settings.set(llm);
    this.provider.set(llm.provider);
    this.setModel(llm.model ?? '');
    this.modelPlaceholder.set('');
    this.url.set(llm.base_url ?? '');
    this.effort.set(llm.reasoning_effort ?? FOLLOW_ENV);
  }

  private setModel(value: string): void {
    this.model.set(value);
    this.previousModel = '';
  }

  /** Cambiando provider si propone il suo modello: quello attuale, o il default del provider. */
  protected changeProvider(id: string): void {
    const llm = this.settings();
    if (!llm) return;
    this.provider.set(id);
    const provider = llm.providers.find((p) => p.id === id);
    this.setModel(id === llm.provider ? llm.model ?? '' : provider?.default_model ?? '');
    this.modelPlaceholder.set(provider?.default_model ? '' : 'nome del modello');
  }

  // Il browser filtra i suggerimenti sul testo del campo: con il modello attuale scritto dentro
  // mostrerebbe solo quello. Al focus il campo si svuota (il modello resta come placeholder) e, se
  // non si scrive niente, all'uscita torna com'era.
  protected openModels(): void {
    if (!this.model()) return;
    this.previousModel = this.model();
    this.previousPlaceholder = this.modelPlaceholder();
    this.modelPlaceholder.set(this.model());
    this.model.set('');
  }

  protected closeModels(): void {
    if (!this.previousModel) return;
    if (!this.model().trim()) this.model.set(this.previousModel);
    this.modelPlaceholder.set(this.previousPlaceholder);
    this.previousModel = '';
  }

  protected async save(): Promise<void> {
    this.saving.set(true);
    this.error.set('');
    try {
      const ollama = this.ollama();
      this.apply(await this.api.chooseLlm({
        provider: this.provider(),
        model: this.model().trim() || this.previousModel,
        base_url: ollama ? this.url().trim() : '',
        reasoning_effort: ollama ? (this.effort() === FOLLOW_ENV ? null : this.effort()) : null,
      }));
      this.open.set(false); // la barra mostra già il modello nuovo
    } catch (error) {
      this.error.set(errorMessage(error));
    } finally {
      this.saving.set(false);
    }
  }
}
