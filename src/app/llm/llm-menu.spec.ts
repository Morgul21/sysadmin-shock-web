import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { LLM, fakeApi, fakeProviders } from '../testing';
import { LlmMenu, llmSummary } from './llm-menu';

describe('llmSummary', () => {
  it('shows reasoning only for Ollama/vLLM', () => {
    expect(llmSummary(LLM)).toBe('Ollama o vLLM, breakfix-qwen3-8b, ragionamento none (dal .env)');
    expect(llmSummary({ ...LLM, provider: 'deepseek', model: 'deepseek-flash', chosen: true }))
      .toBe('DeepSeek, deepseek-flash (scelto qui)');
  });
});

describe('LlmMenu', () => {
  let api: ReturnType<typeof fakeApi>;
  let fixture: ComponentFixture<LlmMenu>;
  let page: HTMLElement;

  beforeEach(async () => {
    api = fakeApi();
    TestBed.configureTestingModule({ imports: [LlmMenu], providers: fakeProviders(api) });
    fixture = TestBed.createComponent(LlmMenu);
    document.body.append(fixture.nativeElement); // per i clic fuori dal menu
    await fixture.whenStable();
    page = fixture.nativeElement as HTMLElement;
  });

  afterEach(() => fixture.nativeElement.remove());

  const details = () => page.querySelector('details')!;

  async function openMenu(): Promise<void> {
    details().open = true;
    details().dispatchEvent(new Event('toggle'));
    await fixture.whenStable();
  }

  it('shows the model in use in the bar, and the providers the backend offers', async () => {
    expect(page.querySelector('.llm-menu-model')?.textContent).toBe('breakfix-qwen3-8b');
    expect(details().open).toBe(false);

    await openMenu();
    const options = [...page.querySelector('select')!.querySelectorAll('option')];
    // DeepSeek c'è ma non si sceglie: senza chiave nel .env lo dice accanto al nome.
    expect(options.map((o) => [o.value, o.disabled])).toEqual([['ollama', false], ['deepseek', true]]);
    expect(options[1].textContent).toContain('manca DEEPSEEK_API_KEY');
    expect(page.textContent).toContain('Domanda e comandi vanno al modello locale');
  });

  it('reloads the settings when opened: the models of the Ollama/vLLM server may have changed', async () => {
    expect(api.llm).toHaveBeenCalledTimes(1);
    await openMenu();
    expect(api.llm).toHaveBeenCalledTimes(2);
  });

  it('closes on a click outside, not on a click inside', async () => {
    await openMenu();
    page.querySelector('.llm-menu-panel')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await fixture.whenStable();
    expect(details().open).toBe(true);

    document.body.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await fixture.whenStable();
    expect(details().open).toBe(false);
  });

  it('saves the choice, then closes and shows the new model', async () => {
    api.chooseLlm.mockResolvedValue({ ...LLM, model: 'qwen3:8b', chosen: true });
    await openMenu();
    page.querySelector<HTMLFormElement>('form')!.requestSubmit();
    await fixture.whenStable();

    expect(api.chooseLlm).toHaveBeenCalledWith(
      { provider: 'ollama', model: 'breakfix-qwen3-8b', base_url: 'http://localhost:11434/v1', reasoning_effort: null });
    expect(details().open).toBe(false);
    expect(page.querySelector('.llm-menu-model')?.textContent).toBe('qwen3:8b');
  });

  it('shows a refused choice inside the menu', async () => {
    api.chooseLlm.mockRejectedValue(new HttpErrorResponse({
      status: 422, error: { detail: 'il server http://10.0.0.5:8002/v1 non risponde su /models' },
    }));
    await openMenu();
    page.querySelector<HTMLFormElement>('form')!.requestSubmit();
    await fixture.whenStable();

    expect(details().open).toBe(true);
    expect(page.querySelector('.llm-menu-panel .verdict.fail')?.textContent).toContain('non risponde su /models');
  });
});
