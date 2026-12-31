/*
 * Copyright 2024-2026 Nordeck IT + Consulting GmbH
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
  calculateUserPowerLevel,
  hasActionPower,
  hasStateEventPower,
  PowerLevelsStateEvent,
  ROOM_VERSION_12_CREATOR,
  StateEvent,
  StateEventCreateContent,
} from '@matrix-widget-toolkit/api';
import { STATE_EVENT_ROOM_NAME } from '@nordeck/matrix-neoboard-react-sdk';
import {
  STATE_EVENT_ROOM_JOIN_RULES,
  STATE_EVENT_TOMBSTONE,
} from '../../model';

export type WhiteboardPermissions = {
  canChangeName: boolean;
  canSendTombstone: boolean;
  canChangeAccess: boolean;
};

export function calculateWhiteboardPermissions(
  powerLevels: StateEvent<PowerLevelsStateEvent> | undefined,
  roomCreateEvent: StateEvent<StateEventCreateContent> | undefined,
  userId: string,
  botUserId: string | undefined,
): WhiteboardPermissions {
  const result: WhiteboardPermissions = {
    canChangeName: false,
    canSendTombstone: false,
    canChangeAccess: false,
  };

  if (powerLevels?.content) {
    result.canChangeName = hasStateEventPower(
      powerLevels.content,
      roomCreateEvent,
      userId,
      STATE_EVENT_ROOM_NAME,
    );
    result.canSendTombstone = hasStateEventPower(
      powerLevels.content,
      roomCreateEvent,
      userId,
      STATE_EVENT_TOMBSTONE,
    );

    const canSendJoinRules = hasStateEventPower(
      powerLevels.content,
      roomCreateEvent,
      userId,
      STATE_EVENT_ROOM_JOIN_RULES,
    );

    if (botUserId) {
      const userPowerLevel = calculateUserPowerLevel(
        powerLevels.content,
        roomCreateEvent,
        userId,
      );
      const botUserPowerLevel = calculateUserPowerLevel(
        powerLevels.content,
        roomCreateEvent,
        botUserId,
      );

      const canManageBot =
        hasActionPower(
          powerLevels.content,
          roomCreateEvent,
          userId,
          'invite',
        ) &&
        hasActionPower(powerLevels.content, roomCreateEvent, userId, 'kick') &&
        hasActionPower(powerLevels.content, roomCreateEvent, userId, 'ban') &&
        (userPowerLevel === ROOM_VERSION_12_CREATOR ||
          (botUserPowerLevel !== ROOM_VERSION_12_CREATOR &&
            userPowerLevel > botUserPowerLevel));

      result.canChangeAccess = canSendJoinRules && canManageBot;
    }
  }

  return result;
}
