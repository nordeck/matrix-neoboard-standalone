/*
 * Copyright 2026 Nordeck IT + Consulting GmbH
 *
 * NeoBoard Standalone is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or (at your
 * option) any later version.
 *
 * NeoBoard Standalone is distributed in the hope that it will be useful, but
 * WITHOUT ANY WARRANTY; without even the implied warranty of MERCHANTABILITY
 * or FITNESS FOR A PARTICULAR PURPOSE.
 *
 * See the GNU Affero General Public License for more details.
 *
 * You should have received a copy of the GNU Affero General Public License
 * along with NeoBoard Standalone. If not, see <https://www.gnu.org/licenses/>.
 */

import { getEnvironment as getEnvironmentMocked } from '@matrix-widget-toolkit/mui';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { getBotUserId } from './getBotUserId';

vi.mock('@matrix-widget-toolkit/mui', async () => ({
  ...(await vi.importActual('@matrix-widget-toolkit/mui')),
  getEnvironment: vi.fn(),
}));

afterEach(() => {
  vi.resetAllMocks();
});

const getEnvironment = vi.mocked(getEnvironmentMocked);

describe('getBotUserId', () => {
  it('should return undefined if not set', () => {
    expect(getBotUserId()).toBeUndefined();
  });

  it('should return user id', () => {
    getEnvironment.mockImplementation((name, defaultValue) =>
      name === 'REACT_APP_BOT_USER_ID'
        ? '@neoboard-bot:example.com'
        : defaultValue,
    );

    expect(getBotUserId()).toBe('@neoboard-bot:example.com');
  });
});
