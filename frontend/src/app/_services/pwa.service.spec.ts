import { InstallState, MIN_VISITS, shouldSuggestInstall } from './pwa.service';

describe('shouldSuggestInstall', () => {
  const now = Date.UTC(2026, 11, 5);
  const ready: InstallState = { canPrompt: true, ios: false, installed: false, visits: MIN_VISITS, snoozeUntil: 0, now };

  it('suggests once the member came back and the browser can install', () => {
    expect(shouldSuggestInstall(ready)).toBeTrue();
  });

  it('never on the first visit', () => {
    expect(shouldSuggestInstall({ ...ready, visits: 1 })).toBeFalse();
  });

  it('not when the app is already installed', () => {
    expect(shouldSuggestInstall({ ...ready, installed: true })).toBeFalse();
  });

  it('not when the browser cannot install it (Firefox on a computer…)', () => {
    expect(shouldSuggestInstall({ ...ready, canPrompt: false })).toBeFalse();
  });

  it('on iPhone, even without an install offer (Share → home screen)', () => {
    expect(shouldSuggestInstall({ ...ready, canPrompt: false, ios: true })).toBeTrue();
  });

  it('waits after "Plus tard", then comes back', () => {
    expect(shouldSuggestInstall({ ...ready, snoozeUntil: now + 1000 })).toBeFalse();
    expect(shouldSuggestInstall({ ...ready, snoozeUntil: now - 1000 })).toBeTrue();
  });
});
