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
  STATE_EVENT_ROOM_MEMBER,
} from '@matrix-widget-toolkit/api';
import { useCallback, useMemo, useState } from 'react';
import { useStore } from 'react-redux';
import { getBotUserId } from '../../lib';
import {
  JoinRule,
  RoomJoinRules,
  STATE_EVENT_ROOM_JOIN_RULES,
} from '../../model';
import { useLoggedIn } from '../../state';
import {
  makeSelectMembership,
  RootState,
  selectRoomJoinRulesById,
  useAppSelector,
  usePowerLevels,
  waitForSelector,
} from '../../store';
import { AccessType, AccessTypeSelect } from './AccessTypeSelect';

export function AccessSelect({ roomId }: { roomId: string }) {
  const store = useStore<RootState>();
  const { standaloneClient, userId } = useLoggedIn();
  const botUserId = getBotUserId();
  const { canChangeAccess } = usePowerLevels({ roomId, userId, botUserId });
  const [isChanging, setIsChanging] = useState(false);

  const joinRule: JoinRule | undefined = useAppSelector(
    (state) => selectRoomJoinRulesById(state, roomId)?.content.join_rule,
  );

  const selectBotMembership = useMemo(() => {
    if (!botUserId) {
      return () => undefined;
    }

    return makeSelectMembership(
      botUserId,
      roomId,
      (membership) => membership === 'invite' || membership === 'join',
    );
  }, [botUserId, roomId]);
  const isBotMember = useAppSelector(selectBotMembership) !== undefined;

  const handleChange = useCallback(
    async (accessType: AccessType) => {
      const newJoinRule = getJoinRule(accessType);
      if (!botUserId || !newJoinRule) {
        return;
      }

      setIsChanging(true);
      try {
        if (accessType === 'anyone' && !isBotMember) {
          const botRoomMemberEvents = await standaloneClient.receiveStateEvents(
            STATE_EVENT_ROOM_MEMBER,
            {
              roomIds: [roomId],
              stateKey: botUserId,
            },
          );

          const isBotBanned = botRoomMemberEvents
            .filter(isValidRoomMemberStateEvent)
            .some((e) => e.content.membership === 'ban');

          if (isBotBanned) {
            await standaloneClient.unban(roomId, botUserId);
          }
          await standaloneClient.invite(roomId, botUserId);
        }

        if (newJoinRule !== joinRule) {
          const roomJoinRules: RoomJoinRules = {
            join_rule: newJoinRule,
          };
          await standaloneClient.sendStateEvent(
            STATE_EVENT_ROOM_JOIN_RULES,
            '',
            roomJoinRules,
            roomId,
          );
        }

        if (accessType === 'private' && isBotMember) {
          await standaloneClient.kick(roomId, botUserId);
        }

        // wait for the changes to be applied to the store
        await waitForSelector(
          store,
          (state) => {
            const currentJoinRule = selectRoomJoinRulesById(state, roomId)
              ?.content.join_rule;
            if (!currentJoinRule) {
              return undefined;
            }

            const currentAccessType = getAccessType(
              currentJoinRule,
              selectBotMembership(state) !== undefined,
            );
            return currentAccessType === accessType ? true : undefined;
          },
          { timeout: 1_000 },
        );
      } catch (error) {
        console.error('Failed to change access type', error);
      } finally {
        setIsChanging(false);
      }
    },
    [
      standaloneClient,
      roomId,
      botUserId,
      isBotMember,
      joinRule,
      store,
      selectBotMembership,
    ],
  );

  if (!joinRule || !botUserId) {
    return null;
  }

  const accessType = getAccessType(joinRule, isBotMember);

  return (
    <AccessTypeSelect
      accessType={accessType}
      onChange={handleChange}
      disabled={!canChangeAccess || isChanging}
      loading={isChanging}
    />
  );
}

function getAccessType(joinRule: JoinRule, isBotMember: boolean): AccessType {
  switch (joinRule) {
    case 'invite':
      return 'private';
    case 'knock':
      return isBotMember ? 'anyone' : 'custom';
    default:
      return 'custom';
  }
}

function getJoinRule(accessType: AccessType): JoinRule | undefined {
  switch (accessType) {
    case 'private':
      return 'invite';
    case 'anyone':
      return 'knock';
    default:
      return undefined;
  }
}
