import { parseInline, parseMarkdown } from './markdown';

describe('parseInline', () => {
  it('reads code, bold and italic', () => {
    expect(parseInline('usa `ls -l` e **poi** *guarda*')).toEqual([
      { type: 'text', text: 'usa ' },
      { type: 'code', text: 'ls -l' },
      { type: 'text', text: ' e ' },
      { type: 'bold', text: 'poi' },
      { type: 'text', text: ' ' },
      { type: 'italic', text: 'guarda' },
    ]);
  });

  it('does not interpret markup inside code', () => {
    // Un indizio con un glob: l'asterisco è parte del comando, non un corsivo.
    expect(parseInline('prova `ls *.log` e `du -sh *`')).toEqual([
      { type: 'text', text: 'prova ' },
      { type: 'code', text: 'ls *.log' },
      { type: 'text', text: ' e ' },
      { type: 'code', text: 'du -sh *' },
    ]);
  });

  it('keeps html as text', () => {
    // Niente innerHTML: un testo con tag resta testo.
    expect(parseInline('<b>no</b>')).toEqual([{ type: 'text', text: '<b>no</b>' }]);
  });
});

describe('parseMarkdown', () => {
  it('reads headings, paragraphs, lists and code blocks', () => {
    const blocks = parseMarkdown([
      '## Titolo',
      'prima riga',
      'seconda riga',
      '',
      '- uno',
      '- due',
      '', // senza la riga vuota "1." continuerebbe l'elenco di prima, come nella UI di sysadmin-shock
      '1. primo',
      '```',
      'ls -l',
      '```',
    ].join('\r\n'));

    expect(blocks.map((b) => b.type)).toEqual(['heading', 'paragraph', 'list', 'list', 'pre']);
    expect(blocks[1]).toEqual({ type: 'paragraph', content: [{ type: 'text', text: 'prima riga seconda riga' }] });
    expect(blocks[2]).toMatchObject({ type: 'list', ordered: false });
    expect(blocks[3]).toMatchObject({ type: 'list', ordered: true });
    expect(blocks[4]).toEqual({ type: 'pre', text: 'ls -l' });
  });

  it('turns ```prova blocks into commands, one per non-empty line', () => {
    expect(parseMarkdown('```prova\npwd\n\nls -la /srv\n```')).toEqual([
      { type: 'commands', commands: ['pwd', 'ls -la /srv'] },
    ]);
  });
});
