/*
 * Copyright 2025-2026 Nordeck IT + Consulting GmbH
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

import isEqual from 'lodash/isEqual';
import { useCallback, useMemo, useState } from 'react';
import { useAsync } from 'react-use';
import { useLoggedIn } from '../../state';
import {
  makeSelectInvites,
  makeSelectWhiteboard,
  useAppSelector,
} from '../../store';
import { useOpenedRoomId } from '../RoomIdProvider';
import { BoardGetAccess } from './BoardGetAccess';
import { BoardInvite } from './BoardInvite';
import { BoardNoAccess } from './BoardNoAccess';
import { BoardNotFound } from './BoardNotFound';
import { BoardView } from './BoardView';
import { getDeclinedRooms } from './declinedRoom';

export const BoardViewWrapper = () => {
  const { standaloneClient, userId } = useLoggedIn();
  const roomId = useOpenedRoomId();
  const selectInvites = useMemo(() => makeSelectInvites(userId), [userId]);
  const selectWhiteboard = useMemo(
    () => makeSelectWhiteboard(roomId),
    [roomId],
  );
  const { value: roomSummary, loading: roomSummaryIsLoading } = useAsync(
    async () => standaloneClient.getRoomSummary(roomId),
    [standaloneClient, roomId],
  );
  const invite = useAppSelector(
    (state) => selectInvites(state)?.find((entry) => entry.roomId === roomId),
    isEqual,
  );
  const whiteboard = useAppSelector(
    (state) => selectWhiteboard(state),
    isEqual,
  );
  const declined = useMemo(
    () => getDeclinedRooms(userId).includes(roomId),
    [userId, roomId],
  );
  const [roomKnocked, setRoomKnocked] = useState<boolean>();

  const handleOnKnockRoom = useCallback(() => {
    setRoomKnocked(true);
  }, []);

  if (roomSummaryIsLoading) {
    return null;
  }

  if (invite && !roomKnocked && roomSummary?.membership !== 'knock') {
    return <BoardInvite invite={invite} />;
  }

  if (whiteboard) {
    return <BoardView />;
  }

  if (declined) {
    return <BoardNoAccess />;
  }

  if (roomSummary?.join_rule === 'knock') {
    const { name, membership } = roomSummary;
    return (
      <BoardGetAccess
        roomId={roomId}
        roomName={name}
        membership={membership}
        onKnockRoom={handleOnKnockRoom}
      />
    );
  }

  return <BoardNotFound />;
};
