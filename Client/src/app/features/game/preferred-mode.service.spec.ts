import { TestBed } from '@angular/core/testing';

import { PREFERRED_MODE_KEY, PreferredModeService } from './preferred-mode.service';

describe('PreferredModeService', () => {
  let service: PreferredModeService;

  beforeEach(() => {
    localStorage.clear();
    service = TestBed.inject(PreferredModeService);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('defaults to TwoPlayer when nothing is stored', () => {
    expect(service.get()).toBe('TwoPlayer');
  });

  it('stores the mode under ttt.preferredMode and reads it back', () => {
    service.set('VsComputer');

    expect(PREFERRED_MODE_KEY).toBe('ttt.preferredMode');
    expect(localStorage.getItem('ttt.preferredMode')).toBe('VsComputer');
    expect(service.get()).toBe('VsComputer');
  });

  it('ignores a stored value that is not a known mode', () => {
    localStorage.setItem('ttt.preferredMode', 'Chaos');

    expect(service.get()).toBe('TwoPlayer');
  });

  it('falls back to the default when storage cannot be read', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('denied', 'SecurityError');
    });

    expect(service.get()).toBe('TwoPlayer');
  });

  it('does not throw when storage cannot be written', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });

    expect(() => service.set('VsComputer')).not.toThrow();
  });
});
