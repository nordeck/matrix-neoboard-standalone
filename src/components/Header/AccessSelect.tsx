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

import { useCallback, useMemo } from 'react';
import { getBotUserId } from '../../lib';
import {
  JoinRule,
  RoomJoinRules,
  STATE_EVENT_ROOM_JOIN_RULES,
} from '../../model';
import { useLoggedIn } from '../../state';
import {
  makeSelectMembership,
  selectRoomJoinRulesById,
  useAppSelector,
  usePowerLevels,
} from '../../store';
import { AccessType, AccessTypeSelect } from './AccessTypeSelect';

export function AccessSelect({ roomId }: { roomId: string }) {
  const { standaloneClient, userId } = useLoggedIn();
  const botUserId = getBotUserId();
  const { canChangeAccess } = usePowerLevels({ roomId, userId, botUserId });

  const joinRule: JoinRule | undefined = useAppSelector(
    (state) => selectRoomJoinRulesById(state, roomId)?.content.join_rule,
  );

  const selectMembership = useMemo(() => {
    if (!botUserId) {
      return () => undefined;
    }

    return makeSelectMembership(
      botUserId,
      roomId,
      (membership) => membership === 'invite' || membership === 'join',
    );
  }, [botUserId, roomId]);
  const botMember = useAppSelector((state) => selectMembership(state));
  const isBotMember = botMember !== undefined;

  const handleChange = useCallback(
    async (accessType: AccessType) => {
      if (!botUserId) {
        return;
      }
      if (accessType === 'anyone' && !isBotMember) {
        await standaloneClient.invite(roomId, botUserId);
      } else if (accessType === 'private' && isBotMember) {
        await standaloneClient.kick(roomId, botUserId);
      }
      const roomJoinRules: RoomJoinRules = {
        join_rule: getJoinRule(accessType),
      };
      await standaloneClient.sendStateEvent(
        STATE_EVENT_ROOM_JOIN_RULES,
        '',
        roomJoinRules,
        roomId,
      );
    },
    [standaloneClient, roomId, botUserId, isBotMember],
  );

  const accessType = getAccessType(joinRule);
  if (!accessType || !canChangeAccess) {
    return null;
  }

  return <AccessTypeSelect accessType={accessType} onChange={handleChange} />;
}

function getAccessType(joinRule: JoinRule | undefined): AccessType | undefined {
  switch (joinRule) {
    case 'invite':
      return 'private';
    case 'knock':
      return 'anyone';
    default:
      return undefined;
  }
}

function getJoinRule(accessType: AccessType): JoinRule {
  switch (accessType) {
    case 'private':
      return 'invite';
    case 'anyone':
      return 'knock';
  }
}
