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
  WhiteboardInstance,
  WhiteboardManager,
} from '@nordeck/matrix-neoboard-react-sdk';
import { BehaviorSubject } from 'rxjs';
import { Mocked, vi } from 'vitest';

/**
 * A whiteboard instance that only mocks the functions that the app uses
 * outside of the board.
 */
export type MockedWhiteboardInstance = WhiteboardInstance &
  Pick<Mocked<WhiteboardInstance>, 'getWhiteboardId' | 'persist' | 'destroy'>;

/**
 * Create a mocked whiteboard instance. `persist` resolves successfully.
 *
 * @param whiteboardId - The id of the whiteboard, which is the event id of
 * its whiteboard event
 */
export function mockWhiteboardInstance(
  whiteboardId = '$whiteboard-event-id',
): MockedWhiteboardInstance {
  const whiteboardInstance: Pick<
    MockedWhiteboardInstance,
    'getWhiteboardId' | 'persist' | 'destroy'
  > = {
    getWhiteboardId: vi.fn<WhiteboardInstance['getWhiteboardId']>(
      () => whiteboardId,
    ),
    persist: vi
      .fn<WhiteboardInstance['persist']>()
      .mockResolvedValue(undefined),
    destroy: vi.fn<WhiteboardInstance['destroy']>(),
  };

  return whiteboardInstance as MockedWhiteboardInstance;
}

export type MockedWhiteboardManager = Mocked<WhiteboardManager> & {
  /**
   * The subject that holds the active whiteboard instance. Tests can emit on
   * it to simulate the board selecting or clearing a whiteboard.
   */
  activeWhiteboardSubject: BehaviorSubject<WhiteboardInstance | undefined>;
};

/**
 * Create a mocked whiteboard manager. `clear` destroys the active whiteboard
 * instance like the real implementation does.
 *
 * @param activeWhiteboardInstance - The initially active whiteboard instance
 */
export function mockWhiteboardManager(
  activeWhiteboardInstance?: WhiteboardInstance,
): MockedWhiteboardManager {
  const activeWhiteboardSubject = new BehaviorSubject<
    WhiteboardInstance | undefined
  >(activeWhiteboardInstance);

  return {
    activeWhiteboardSubject,
    selectActiveWhiteboardInstance:
      vi.fn<WhiteboardManager['selectActiveWhiteboardInstance']>(),
    getActiveWhiteboardInstance: vi.fn<
      WhiteboardManager['getActiveWhiteboardInstance']
    >(() => activeWhiteboardSubject.getValue()),
    getActiveWhiteboardSubject: vi.fn<
      WhiteboardManager['getActiveWhiteboardSubject']
    >(() => activeWhiteboardSubject),
    clear: vi.fn<WhiteboardManager['clear']>(() => {
      activeWhiteboardSubject.getValue()?.destroy();
      activeWhiteboardSubject.next(undefined);
    }),
  };
}
