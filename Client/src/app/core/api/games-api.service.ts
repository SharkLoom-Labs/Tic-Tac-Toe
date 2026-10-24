import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { GameMode, GameState, Player } from '../models/game.models';
import { API_BASE_URL } from './api-base-url.token';

@Injectable({ providedIn: 'root' })
export class GamesApiService {
  private readonly http = inject(HttpClient);
  private readonly gamesUrl = `${inject(API_BASE_URL)}/games`;

  create(mode: GameMode): Observable<GameState> {
    return this.http.post<GameState>(this.gamesUrl, { mode });
  }

  get(id: string): Observable<GameState> {
    return this.http.get<GameState>(this.gameUrl(id));
  }

  move(id: string, player: Player, cellIndex: number): Observable<GameState> {
    return this.http.post<GameState>(`${this.gameUrl(id)}/moves`, { player, cellIndex });
  }

  undo(id: string): Observable<GameState> {
    return this.http.post<GameState>(`${this.gameUrl(id)}/undo`, null);
  }

  reset(id: string): Observable<GameState> {
    return this.http.post<GameState>(`${this.gameUrl(id)}/reset`, null);
  }

  // The id comes from the address bar, so it must not be able to alter the request path.
  private gameUrl(id: string): string {
    return `${this.gamesUrl}/${encodeURIComponent(id)}`;
  }
}
