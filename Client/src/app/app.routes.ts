import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', redirectTo: 'game/new', pathMatch: 'full' },
  {
    path: 'game/:id',
    title: 'Tic Tac Toe',
    loadComponent: () =>
      import('./features/game/game-page/game-page.component').then((m) => m.GamePageComponent),
  },
  { path: '**', redirectTo: 'game/new' },
];
