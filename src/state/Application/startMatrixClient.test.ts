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

import {
  ClientEvent,
  MatrixClient,
  MatrixError,
  SyncState,
} from 'matrix-js-sdk';
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  Mocked,
  vi,
} from 'vitest';
import { getMockClientWithEventEmitter } from '../../lib/test';
import { mockMatrixCredentials } from '../../lib/testUtils';
import { Credentials } from '../Credentials';
import { createMatrixClient } from './createMatrixClient';
import { startMatrixClient } from './startMatrixClient';

vi.mock('./createMatrixClient', () => ({
  createMatrixClient: vi.fn(),
}));

describe('startMatrixClient', () => {
  let credentials: Credentials;
  let client: Mocked<MatrixClient>;

  beforeEach(() => {
    localStorage.clear();
    credentials = new Credentials();
    credentials.setMatrixCredentials(mockMatrixCredentials());

    client = getMockClientWithEventEmitter({
      startClient: vi.fn().mockResolvedValue(undefined),
      stopClient: vi.fn(),
    });
    vi.mocked(createMatrixClient).mockReturnValue(client);
  });

  afterEach(() => {
    client.removeAllListeners();
  });

  it('should resolve after initial sync', async () => {
    const clientPromise = startMatrixClient(credentials);
    await vi.waitFor(() => expect(client.startClient).toHaveBeenCalled());
    client.emit(ClientEvent.Sync, SyncState.Prepared, null);

    await expect(clientPromise).resolves.toBe(client);
  });

  it('should resolve after initial sync if reconnected', async () => {
    const clientPromise = startMatrixClient(credentials);
    await vi.waitFor(() => expect(client.startClient).toHaveBeenCalled());
    client.emit(ClientEvent.Sync, SyncState.Reconnecting, null);
    client.emit(ClientEvent.Sync, SyncState.Prepared, null);

    await expect(clientPromise).resolves.toBe(client);
  });

  it('should reject if startClient fails', async () => {
    client.startClient.mockRejectedValue(new Error('Start failed'));

    await expect(startMatrixClient(credentials)).rejects.toThrow(
      'Start failed',
    );
    expect(client.stopClient).toHaveBeenCalled();
  });

  it.each([SyncState.Error, SyncState.Stopped])(
    'should reject on %s',
    async (state) => {
      const clientPromise = startMatrixClient(credentials);
      await vi.waitFor(() => expect(client.startClient).toHaveBeenCalled());
      client.emit(ClientEvent.Sync, SyncState.Reconnecting, null);
      client.emit(ClientEvent.Sync, state, null, {
        error: new MatrixError({ errcode: 'M_UNKNOWN' }),
      });

      await expect(clientPromise).rejects.toEqual(
        new Error(`Initial sync failed: ${state}`, {
          cause: expect.any(MatrixError),
        }),
      );
      expect(client.stopClient).toHaveBeenCalled();
    },
  );
});
