import { Routes } from '@angular/router';

import { MapPage } from './pages/map-page';
import { WorkPage } from './pages/work-page';

// Gli stessi indirizzi della UI di sysadmin-shock, senza il #: /basi/5/2 è la lezione 5, esercizio 2.
export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'basi' },
  { path: 'basi', component: MapPage, data: { kind: 'basi' }, title: 'Basi · Sysadmin Shock' },
  { path: 'challenge', component: MapPage, data: { kind: 'challenge' }, title: 'Challenge · Sysadmin Shock' },
  { path: 'basi/:id', component: WorkPage, data: { kind: 'basi' }, title: 'Basi · Sysadmin Shock' },
  { path: 'basi/:id/:step', component: WorkPage, data: { kind: 'basi' }, title: 'Basi · Sysadmin Shock' },
  { path: 'challenge/:id', component: WorkPage, data: { kind: 'challenge' }, title: 'Challenge · Sysadmin Shock' },
  { path: 'oracolo', component: WorkPage, data: { kind: 'oracolo' }, title: 'Oracolo · Sysadmin Shock' },
  { path: '**', redirectTo: 'basi' },
];
