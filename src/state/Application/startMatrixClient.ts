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
import { deleteDocumentCache } from '@nordeck/matrix-neoboard-react-sdk';
import {
  ClientEvent,
  MatrixClient,
  MatrixError,
  SyncState,
  type ClientEventHandlerMap,
} from 'matrix-js-sdk';
import { Credentials } from '../Credentials';
import { createMatrixClient } from './createMatrixClient';

export async function startMatrixClient(
  credentials: Credentials,
): Promise<MatrixClient | undefined> {
  const oidcCredentials = credentials.getOidcCredentials();
  const matrixCredentials = credentials.getMatrixCredentials();

  if (matrixCredentials === null) {
    return undefined;
  }

  const matrixClient = createMatrixClient(
    matrixCredentials,
    oidcCredentials?.clientId,
    (tokens) => credentials.updateAccessTokens(tokens),
  );

  // Send a whoami request before starting the client
  // to ensure that we can connect to the server with valid credentials.
  try {
    await matrixClient.whoami();
  } catch (error) {
    const matrixError = error as MatrixError;
    if (matrixError.name === 'M_UNKNOWN_TOKEN') {
      // An invalid token is nothing that can be recover from.
      // Clear the credentials.
      credentials.clear();

      // The session has ended, so delete the documents it cached.
      await deleteDocumentCache();

      // Re-throw the error.
      throw error;
    }
  }

  const { initialSyncPromise, removeListener } =
    waitForInitialSync(matrixClient);

  try {
    await Promise.all([matrixClient.startClient(), initialSyncPromise]);
  } catch (error) {
    matrixClient.stopClient();
    throw error;
  } finally {
    removeListener();
  }

  return matrixClient;
}

function waitForInitialSync(matrixClient: MatrixClient): {
  initialSyncPromise: Promise<void>;
  removeListener: () => void;
} {
  const { promise, resolve, reject } = Promise.withResolvers<void>();

  const onSync: ClientEventHandlerMap[ClientEvent.Sync] = (
    state,
    _prevState,
    data,
  ) => {
    if (state === SyncState.Prepared) {
      resolve();
    } else if (state === SyncState.Error || state === SyncState.Stopped) {
      reject(
        new Error(`Initial sync failed: ${state}`, { cause: data?.error }),
      );
    }
  };

  matrixClient.on(ClientEvent.Sync, onSync);

  return {
    initialSyncPromise: promise,
    removeListener: () => matrixClient.off(ClientEvent.Sync, onSync),
  };
}
