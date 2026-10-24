import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { Scoreboard } from '../models/game.models';
import { API_BASE_URL } from './api-base-url.token';

@Injectable({ providedIn: 'root' })
export class ScoreboardApiService {
  private readonly http = inject(HttpClient);
  private readonly scoreboardUrl = `${inject(API_BASE_URL)}/scoreboard`;

  get(): Observable<Scoreboard> {
    return this.http.get<Scoreboard>(this.scoreboardUrl);
  }

  reset(): Observable<Scoreboard> {
    return this.http.post<Scoreboard>(`${this.scoreboardUrl}/reset`, null);
  }
}
