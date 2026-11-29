import { TestBed } from '@angular/core/testing';

import { PROGRESS_KEY, Progress, parseProgress } from './progress';

describe('parseProgress', () => {
  it('starts from zero on missing or broken data', () => {
    const empty = { exercises: [], tickets: [] };
    expect(parseProgress(null)).toEqual(empty);
    expect(parseProgress('{non json')).toEqual(empty);
    expect(parseProgress('{"exercises": "5.1"}')).toEqual(empty);
  });
});

describe('Progress', () => {
  beforeEach(() => localStorage.clear());

  it('reads the progress saved by the sysadmin-shock UI (same key and format)', () => {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify({ exercises: ['1.1'], tickets: [3] }));
    const progress = TestBed.inject(Progress);

    expect(progress.exerciseDone('1.1')).toBe(true);
    expect(progress.ticketDone(3)).toBe(true);
    expect(progress.ticketDone(4)).toBe(false);
  });

  it('saves what is marked, once', () => {
    const progress = TestBed.inject(Progress);
    progress.markExercise('5.2');
    progress.markExercise('5.2');
    progress.markTicket(1);

    expect(JSON.parse(localStorage.getItem(PROGRESS_KEY)!)).toEqual({ exercises: ['5.2'], tickets: [1] });
  });
});
