import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';

import { HttpErrorResponse } from '@angular/common/http';
import { LESSONS, TICKET, TICKETS, exercise, fakeApi, fakeProviders, fakeTerminal } from '../testing';
import { Progress } from './progress';
import { Session, requestedUrl, urlOf } from './session';

describe('urlOf / requestedUrl', () => {
  it('give the same address for what is active and what the router asks', () => {
    expect(urlOf(TICKET)).toBe('/challenge/1');
    expect(urlOf(exercise('5.2'))).toBe('/basi/5/2');
    expect(urlOf({ kind: 'oracolo', guide: '', license: '', files: [] })).toBe('/oracolo');
    expect(requestedUrl('challenge', '1', null)).toBe('/challenge/1');
    expect(requestedUrl('basi', '5', '2')).toBe('/basi/5/2');
    expect(requestedUrl('basi', '5', null)).toBe('/basi/5');
    expect(requestedUrl('oracolo', null, null)).toBe('/oracolo');
  });
});

describe('Session', () => {
  let api: ReturnType<typeof fakeApi>;
  let terminal: ReturnType<typeof fakeTerminal>;
  let session: Session;
  let navigate: ReturnType<typeof vi.spyOn>;

  async function setup(active: unknown = null): Promise<void> {
    localStorage.clear();
    api = fakeApi();
    api.active.mockResolvedValue(active);
    terminal = fakeTerminal();
    TestBed.configureTestingModule({ providers: [provideRouter([]), ...fakeProviders(api, terminal)] });
    navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    session = TestBed.inject(Session);
    await session.init();
  }

  it('loads lessons, tickets and what is active; reconnects the terminal to an active sandbox', async () => {
    await setup(TICKET);

    expect(session.lessons()).toEqual(LESSONS);
    expect(session.tickets()).toEqual(TICKETS);
    expect(session.current()).toEqual(TICKET);
    expect(terminal.connect).toHaveBeenCalledOnce();
  });

  it('says when the server cannot be reached', async () => {
    localStorage.clear();
    api = fakeApi();
    api.lessons.mockRejectedValue(new HttpErrorResponse({ status: 0 }));
    TestBed.configureTestingModule({ providers: [provideRouter([]), ...fakeProviders(api)] });
    session = TestBed.inject(Session);
    await session.init();

    expect(session.error()).toBe('Server non raggiungibile: server non raggiungibile');
  });

  it('does not restart the sandbox for the ticket that is already active', async () => {
    // Ricaricando la pagina si resta dove si era: quello che si è fatto nel terminale non si perde.
    await setup(TICKET);
    await session.open('challenge', '1', null);

    expect(api.startTicket).not.toHaveBeenCalled();
    expect(session.rendered()?.view).toEqual(TICKET);
  });

  it('starts a new sandbox for another ticket, then a new shell', async () => {
    await setup(TICKET);
    await session.open('challenge', '2', null);

    expect(api.startTicket).toHaveBeenCalledWith(2);
    expect(session.current()).toMatchObject({ kind: 'ticket', number: 2 });
    expect(terminal.connect).toHaveBeenCalledTimes(2); // all'avvio dell'app, poi per la sandbox nuova
  });

  it('opens the first exercise not yet passed, and fixes the address', async () => {
    await setup();
    TestBed.inject(Progress).markExercise('5.1');
    await session.open('basi', '5', null);
    await Promise.resolve();

    expect(api.startExercise).toHaveBeenCalledWith('5.2');
    expect(navigate).toHaveBeenCalledWith('/basi/5/2', { replaceUrl: true });
  });

  it('ignores the address it has just fixed', async () => {
    await setup();
    await session.open('basi', '5', null);
    const shown = session.rendered();
    await session.open('basi', '5', '1');

    expect(api.startExercise).toHaveBeenCalledOnce();
    expect(session.rendered()).toBe(shown);
  });

  it('sends unknown lessons and tickets back to the map', async () => {
    await setup();
    await session.open('basi', '99', null);
    await session.open('challenge', '99', null);

    expect(navigate).toHaveBeenCalledWith('/basi');
    expect(navigate).toHaveBeenCalledWith('/challenge');
    expect(api.startExercise).not.toHaveBeenCalled();
    expect(api.startTicket).not.toHaveBeenCalled();
  });

  it('shows why a sandbox did not start', async () => {
    await setup();
    api.startTicket.mockRejectedValue(new HttpErrorResponse({
      status: 503, error: { detail: 'avvio fallito: Docker Desktop è avviato?' },
    }));
    await session.open('challenge', '1', null);

    expect(session.error()).toBe('avvio fallito: Docker Desktop è avviato?');
    expect(session.rendered()).toBeNull();
    expect(session.loading()).toBe(false);
  });
});
