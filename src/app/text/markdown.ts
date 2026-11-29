// Il testo di lezioni, esercizi, indizi e tutor: un markdown minimo, come nella UI di sysadmin-shock.
// Invece di produrre HTML (che andrebbe passato a innerHTML), produce una struttura che i template
// disegnano: niente sanitizer da aggirare, e i blocchi ```prova diventano pulsanti veri.

export type Inline =
  | { type: 'text'; text: string }
  | { type: 'code'; text: string }
  | { type: 'bold'; text: string }
  | { type: 'italic'; text: string };

export type Block =
  | { type: 'heading'; content: Inline[] }
  | { type: 'paragraph'; content: Inline[] }
  | { type: 'list'; ordered: boolean; items: Inline[][] }
  | { type: 'pre'; text: string }
  | { type: 'commands'; commands: string[] }; // ```prova: un pulsante per riga, esegue nel terminale

const LIST_ITEM = /^(- |\d+\. )/;

/** `comando`, **grassetto** e *corsivo*. Dentro il codice non si interpreta niente (`ls *` resta così). */
export function parseInline(text: string): Inline[] {
  const result: Inline[] = [];
  text.split(/(`[^`]+`)/).forEach((part, i) => {
    if (!part) return;
    if (i % 2 === 1) {
      result.push({ type: 'code', text: part.slice(1, -1) });
      return;
    }
    part.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/).forEach((piece, j) => {
      if (!piece) return;
      if (j % 2 === 0) result.push({ type: 'text', text: piece });
      else if (piece.startsWith('**')) result.push({ type: 'bold', text: piece.slice(2, -2) });
      else result.push({ type: 'italic', text: piece.slice(1, -1) });
    });
  });
  return result;
}

/** Titoli ##, paragrafi, elenchi (- e 1.), blocchi ``` e ```prova. */
export function parseMarkdown(text: string): Block[] {
  const lines = text.replace(/\r/g, '').split('\n');
  const blocks: Block[] = [];
  const special = (line: string) => /^(```|## |- |\d+\. )/.test(line) || !line.trim();
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const fence = line.match(/^```(\w*)/);
    if (fence) {
      const body: string[] = [];
      for (i += 1; i < lines.length && !lines[i].startsWith('```'); i += 1) body.push(lines[i]);
      i += 1;
      blocks.push(fence[1] === 'prova'
        ? { type: 'commands', commands: body.filter((c) => c.trim()) }
        : { type: 'pre', text: body.join('\n') });
    } else if (line.startsWith('## ')) {
      blocks.push({ type: 'heading', content: parseInline(line.slice(3)) });
      i += 1;
    } else if (LIST_ITEM.test(line)) {
      const ordered = /^\d/.test(line);
      const items: Inline[][] = [];
      for (; i < lines.length && LIST_ITEM.test(lines[i]); i += 1) {
        items.push(parseInline(lines[i].replace(LIST_ITEM, '')));
      }
      blocks.push({ type: 'list', ordered, items });
    } else if (!line.trim()) {
      i += 1;
    } else {
      const paragraph: string[] = [];
      for (; i < lines.length && !special(lines[i]); i += 1) paragraph.push(lines[i]);
      blocks.push({ type: 'paragraph', content: parseInline(paragraph.join(' ')) });
    }
  }
  return blocks;
}
