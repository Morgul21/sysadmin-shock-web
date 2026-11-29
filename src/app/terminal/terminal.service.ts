import { Injectable, signal } from '@angular/core';
import { FitAddon } from '@xterm/addon-fit';
import { Terminal } from '@xterm/xterm';

/** Messaggi verso il backend (web.py, /ws/terminal): testo digitato o nuove dimensioni. */
type TerminalMessage = { input: string } | { resize: [number, number] };

export function terminalUrl(location: Pick<Location, 'protocol' | 'host'>, cols: number, rows: number): string {
  const scheme = location.protocol === 'https:' ? 'wss' : 'ws';
  return `${scheme}://${location.host}/ws/terminal?cols=${cols}&rows=${rows}`;
}

/**
 * Il terminale: una bash di root nella sandbox, collegata da un websocket. Uno solo per tutta l'app, e
 * vive più a lungo delle pagine: tornando alla mappa e poi al ticket la sessione resta quella (come nella
 * UI di sysadmin-shock, dove il terminale era nascosto e non chiuso). Il componente ss-terminal gli presta
 * solo il posto nella pagina.
 */
@Injectable({ providedIn: 'root' })
export class TerminalService {
  /** La sessione è finita (exit, sandbox ricreata, server giù): la pagina offre di riaprirla. */
  readonly closed = signal(false);

  private readonly term = new Terminal({
    cursorBlink: true,
    fontFamily: '"Cascadia Mono", Consolas, ui-monospace, monospace',
    fontSize: 14,
    // Gli stessi toni della pagina (styles.css): verde tenue su fondo verde-nero, cursore ambra.
    theme: {
      background: '#0a1311',
      foreground: '#a6cdb8',
      cursor: '#d9a441',
      cursorAccent: '#0a1311',
      selectionBackground: '#2f6e5c88',
    },
  });
  private readonly fitAddon = new FitAddon();
  // xterm si apre una volta sola: poi questo contenitore si sposta da una pagina all'altra.
  private readonly container = document.createElement('div');
  private opened = false;
  private socket: WebSocket | null = null;

  constructor() {
    this.container.className = 'terminal-host';
    this.term.loadAddon(this.fitAddon);
    this.term.onData((data) => this.send({ input: data }));
    this.term.onResize(({ cols, rows }) => this.send({ resize: [cols, rows] }));
  }

  /** Mette il terminale dentro `host` (il componente ss-terminal). */
  attach(host: HTMLElement): void {
    host.append(this.container);
    if (!this.opened) {
      this.term.open(this.container);
      this.opened = true;
    }
    this.fit();
  }

  detach(host: HTMLElement): void {
    if (this.container.parentElement === host) this.container.remove();
  }

  fit(): void {
    // Nascosto (es. sulla mappa) non ha dimensioni: fit() non cambierebbe niente.
    if (this.opened && this.container.isConnected && this.container.clientWidth) this.fitAddon.fit();
  }

  /** Nuova sessione: dopo l'avvio di una sandbox la shell di prima non esiste più. */
  connect(): void {
    if (this.socket) {
      this.socket.onclose = null;
      this.socket.close();
    }
    this.term.reset();
    this.closed.set(false);
    const socket = new WebSocket(terminalUrl(location, this.term.cols, this.term.rows));
    socket.binaryType = 'arraybuffer';
    socket.onmessage = (event) =>
      this.term.write(typeof event.data === 'string' ? event.data : new Uint8Array(event.data));
    socket.onclose = () => this.closed.set(true);
    this.socket = socket;
    this.term.focus();
  }

  /** Scrive il comando nel terminale e lo esegue: i pulsanti di lezioni, ticket e Oracolo. */
  run(command: string): void {
    this.send({ input: command + '\r' });
    this.term.focus();
  }

  private send(message: TerminalMessage): void {
    if (this.socket?.readyState === WebSocket.OPEN) this.socket.send(JSON.stringify(message));
  }
}
