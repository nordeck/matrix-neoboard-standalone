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
  isValidRoomMemberStateEvent,
  RoomEvent,
  RoomMemberStateEventContent,
  STATE_EVENT_ROOM_MEMBER,
  StateEvent,
} from '@matrix-widget-toolkit/api';
import {
  deleteDocumentsFromCache,
  isDocumentCacheEnabled,
  isValidWhiteboardStateEvent,
  pruneDocumentCache,
  STATE_EVENT_WHITEBOARD,
  useWhiteboardManager,
  Whiteboard,
  WhiteboardManager,
} from '@nordeck/matrix-neoboard-react-sdk';
import { Symbols } from 'matrix-widget-api';
import { useEffect } from 'react';
import { filter, firstValueFrom, mergeMap } from 'rxjs';
import { useLoggedIn } from '../../state';
import { StandaloneClient } from '../../toolkit/standalone';

/**
 * Removes documents from the cache that belong to rooms the user no
 * longer has access to:
 */
export function useDocumentCacheCleanup(): void {
  const { userId, standaloneClient } = useLoggedIn();
  const whiteboardManager = useWhiteboardManager();

  useEffect(() => {
    if (!isDocumentCacheEnabled()) {
      // The SDK already deletes the whole cache if it is disabled
      return;
    }

    pruneDocumentCacheToJoinedRooms(standaloneClient, userId);

    const subscription = standaloneClient
      .eventsObservable()
      .pipe(
        filter(isOwnLeaveOrBanEvent(userId)),
        mergeMap((event) =>
          deleteRoomDocumentsFromCache(
            standaloneClient,
            whiteboardManager,
            event.room_id,
          ),
        ),
      )
      .subscribe();

    return () => subscription.unsubscribe();
  }, [standaloneClient, userId, whiteboardManager]);
}

/**
 * Deletes all cached documents, except the ones of whiteboards in rooms the
 * user has joined.
 */
async function pruneDocumentCacheToJoinedRooms(
  standaloneClient: StandaloneClient,
  userId: string,
): Promise<void> {
  try {
    const [memberships, whiteboards] = await Promise.all([
      standaloneClient.receiveStateEvents(STATE_EVENT_ROOM_MEMBER, {
        stateKey: userId,
        roomIds: Symbols.AnyRoom,
      }),
      standaloneClient.receiveStateEvents<Whiteboard>(STATE_EVENT_WHITEBOARD, {
        roomIds: Symbols.AnyRoom,
      }),
    ]);

    const joinedRoomIds = new Set(
      memberships
        .filter(isValidRoomMemberStateEvent)
        .filter((event) => event.content.membership === 'join')
        .map((event) => event.room_id),
    );
    const documentIdsToKeep = whiteboards
      .filter(isValidWhiteboardStateEvent)
      .filter((event) => joinedRoomIds.has(event.room_id))
      .map((event) => event.content.documentId);

    await pruneDocumentCache(documentIdsToKeep);
  } catch (error) {
    console.warn('Could not prune the document cache', error);
  }
}

function isOwnLeaveOrBanEvent(userId: string) {
  return (
    event: RoomEvent | StateEvent,
  ): event is StateEvent<RoomMemberStateEventContent> =>
    event.type === STATE_EVENT_ROOM_MEMBER &&
    'state_key' in event &&
    event.state_key === userId &&
    isValidRoomMemberStateEvent(event) &&
    ['leave', 'ban'].includes(event.content.membership);
}

/**
 * Deletes the cached documents of all whiteboards in a room. If one of them
 * is open, waits until the board destroyed it, so that it doesn't store the
 * document again.
 */
async function deleteRoomDocumentsFromCache(
  standaloneClient: StandaloneClient,
  whiteboardManager: WhiteboardManager,
  roomId: string,
): Promise<void> {
  try {
    // The room is still known after leaving it, including its state
    const whiteboards = (
      await standaloneClient.receiveStateEvents<Whiteboard>(
        STATE_EVENT_WHITEBOARD,
        { roomIds: [roomId] },
      )
    ).filter(isValidWhiteboardStateEvent);

    if (whiteboards.length === 0) {
      return;
    }

    // The id of a whiteboard instance is the event id of its whiteboard event
    const whiteboardIds = whiteboards.map((event) => event.event_id);
    await firstValueFrom(
      whiteboardManager
        .getActiveWhiteboardSubject()
        .pipe(
          filter(
            (instance) =>
              instance === undefined ||
              !whiteboardIds.includes(instance.getWhiteboardId()),
          ),
        ),
    );

    await deleteDocumentsFromCache(
      whiteboards.map((event) => event.content.documentId),
    );
  } catch (error) {
    console.warn(
      `Could not delete the cached documents of room ${roomId}`,
      error,
    );
  }
}
