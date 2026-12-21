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
  RoomEvent,
  RoomMemberStateEventContent,
  StateEvent,
} from '@matrix-widget-toolkit/api';
import {
  deleteDocumentsFromCache,
  isDocumentCacheEnabled,
  pruneDocumentCache,
  WhiteboardManagerProvider,
} from '@nordeck/matrix-neoboard-react-sdk';
import {
  mockRoomMember,
  mockWhiteboard,
} from '@nordeck/matrix-neoboard-react-sdk/src/lib/testUtils/matrixTestUtils';
import { renderHook, waitFor } from '@testing-library/react';
import { ComponentType, PropsWithChildren } from 'react';
import { Subject } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MockedWhiteboardManager, mockWhiteboardManager } from '../../lib/test';
import { mockLoggedInApis } from '../../lib/testUtils';
import { LoggedInProvider } from '../../state';
import {
  MockedStandaloneClient,
  mockStandaloneClient,
} from '../../toolkit/standalone/client/mockStandaloneClient';
import { useDocumentCacheCleanup } from './useDocumentCacheCleanup';

vi.mock('@nordeck/matrix-neoboard-react-sdk', async () => ({
  ...(await vi.importActual('@nordeck/matrix-neoboard-react-sdk')),
  deleteDocumentsFromCache: vi.fn(),
  isDocumentCacheEnabled: vi.fn(),
  pruneDocumentCache: vi.fn(),
}));

const userId = '@alice:example.com';

/** Room state per room: the user's membership and the whiteboard. */
const rooms = {
  '!room-a:example.com': { membership: 'join', name: 'a' },
  '!room-b:example.com': { membership: 'join', name: 'b' },
  '!room-c:example.com': { membership: 'leave', name: 'c' },
} as const;

type RoomId = keyof typeof rooms;

function mockRoomWhiteboard(roomId: RoomId) {
  const { name } = rooms[roomId];
  return {
    ...mockWhiteboard({
      event_id: `$whiteboard-${name}`,
      state_key: `whiteboard-${name}`,
      content: { documentId: `$document-${name}` },
    }),
    room_id: roomId,
  };
}

function mockMembership(
  roomId: string,
  membership: RoomMemberStateEventContent['membership'],
  { state_key = userId, sender = userId } = {},
): StateEvent<RoomMemberStateEventContent> {
  return {
    ...mockRoomMember({ state_key, content: { membership } }),
    room_id: roomId,
    sender,
  };
}

describe('useDocumentCacheCleanup', () => {
  let standaloneClient: MockedStandaloneClient;
  let eventsSubject: Subject<RoomEvent | StateEvent>;
  let whiteboardManager: MockedWhiteboardManager;
  let Wrapper: ComponentType<PropsWithChildren>;

  beforeEach(() => {
    vi.mocked(isDocumentCacheEnabled).mockReturnValue(true);
    vi.mocked(deleteDocumentsFromCache).mockReset().mockResolvedValue();
    vi.mocked(pruneDocumentCache).mockReset().mockResolvedValue();

    standaloneClient = mockStandaloneClient();
    eventsSubject = new Subject();
    standaloneClient.eventsObservable.mockReturnValue(eventsSubject);
    standaloneClient.receiveStateEvents.mockImplementation(
      async (eventType, { roomIds }) => {
        const roomIdList = (
          Array.isArray(roomIds) ? roomIds : Object.keys(rooms)
        ) as RoomId[];

        if (roomIdList.some((roomId) => !(roomId in rooms))) {
          throw new Error('Room not found');
        }

        if (eventType === 'm.room.member') {
          return roomIdList.map((roomId) =>
            mockMembership(roomId, rooms[roomId].membership),
          );
        }

        if (eventType === 'net.nordeck.whiteboard') {
          return roomIdList.map(mockRoomWhiteboard);
        }

        return [];
      },
    );

    const { loggedInState } = mockLoggedInApis({
      userId,
      roomId: '!room-a:example.com',
      standaloneClient,
    });
    whiteboardManager = mockWhiteboardManager();

    Wrapper = ({ children }: PropsWithChildren) => (
      <LoggedInProvider loggedInState={loggedInState}>
        <WhiteboardManagerProvider whiteboardManager={whiteboardManager}>
          {children}
        </WhiteboardManagerProvider>
      </LoggedInProvider>
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('should keep only the documents of joined rooms after the login', async () => {
    renderHook(() => useDocumentCacheCleanup(), { wrapper: Wrapper });

    await waitFor(() => {
      expect(pruneDocumentCache).toHaveBeenCalledWith([
        '$document-a',
        '$document-b',
      ]);
    });
  });

  it('should not prune the document cache if the room state cannot be read', async () => {
    const consoleWarnSpy = vi
      .spyOn(console, 'warn')
      .mockImplementation(() => {});
    const error = new Error('test_error');
    standaloneClient.receiveStateEvents.mockRejectedValue(error);

    renderHook(() => useDocumentCacheCleanup(), { wrapper: Wrapper });

    await waitFor(() => {
      expect(consoleWarnSpy).toHaveBeenCalledWith(
        'Could not prune the document cache',
        error,
      );
    });
    expect(pruneDocumentCache).not.toHaveBeenCalled();
  });

  it.each([
    ['leaves', mockMembership('!room-a:example.com', 'leave')],
    [
      'is kicked from',
      mockMembership('!room-a:example.com', 'leave', {
        sender: '@bob:example.com',
      }),
    ],
    [
      'is banned from',
      mockMembership('!room-a:example.com', 'ban', {
        sender: '@bob:example.com',
      }),
    ],
  ])(
    'should delete the documents of a room the user %s',
    async (_, membershipEvent) => {
      renderHook(() => useDocumentCacheCleanup(), { wrapper: Wrapper });

      eventsSubject.next(membershipEvent);

      await waitFor(() => {
        expect(deleteDocumentsFromCache).toHaveBeenCalledWith(['$document-a']);
      });
    },
  );

  it('should ignore other membership changes', async () => {
    renderHook(() => useDocumentCacheCleanup(), { wrapper: Wrapper });

    // The user joins a room
    eventsSubject.next(mockMembership('!room-a:example.com', 'join'));
    // Another user leaves a room
    eventsSubject.next(
      mockMembership('!room-a:example.com', 'leave', {
        state_key: '@bob:example.com',
        sender: '@bob:example.com',
      }),
    );
    // The user leaves a room
    eventsSubject.next(mockMembership('!room-b:example.com', 'leave'));

    await waitFor(() => {
      expect(deleteDocumentsFromCache).toHaveBeenCalledWith(['$document-b']);
    });
    expect(deleteDocumentsFromCache).toHaveBeenCalledTimes(1);
  });

  it('should keep handling membership changes if a room is unknown', async () => {
    const consoleWarnSpy = vi
      .spyOn(console, 'warn')
      .mockImplementation(() => {});
    renderHook(() => useDocumentCacheCleanup(), { wrapper: Wrapper });

    eventsSubject.next(mockMembership('!unknown:example.com', 'leave'));
    eventsSubject.next(mockMembership('!room-a:example.com', 'leave'));

    await waitFor(() => {
      expect(deleteDocumentsFromCache).toHaveBeenCalledWith(['$document-a']);
    });
    expect(consoleWarnSpy).toHaveBeenCalledWith(
      'Could not delete the cached documents of room !unknown:example.com',
      new Error('Room not found'),
    );
  });

  it('should stop listening to membership changes when it unmounts', () => {
    const { unmount } = renderHook(() => useDocumentCacheCleanup(), {
      wrapper: Wrapper,
    });
    expect(eventsSubject.observed).toBe(true);

    unmount();

    expect(eventsSubject.observed).toBe(false);
  });

  it('should do nothing if the document cache is disabled', async () => {
    vi.mocked(isDocumentCacheEnabled).mockReturnValue(false);

    renderHook(() => useDocumentCacheCleanup(), { wrapper: Wrapper });

    expect(eventsSubject.observed).toBe(false);
    expect(standaloneClient.receiveStateEvents).not.toHaveBeenCalled();
    expect(pruneDocumentCache).not.toHaveBeenCalled();
  });
});
