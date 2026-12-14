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
  PowerLevelsStateEvent,
  StateEvent,
  StateEventCreateContent,
} from '@matrix-widget-toolkit/api';
import {
  calculateWhiteboardPermissions,
  WhiteboardPermissions,
} from '../../lib/matrix';
import { useAppSelector } from '../reduxToolkitHooks';
import { selectRoomPowerLevelsEventByRoomId } from './PowerLevelsApi';
import { selectRoomCreateEventByRoomId } from './roomCreateApi';

export function usePowerLevels({
  roomId,
  userId,
  botUserId,
}: {
  roomId: string;
  userId: string;
  botUserId?: string;
}): WhiteboardPermissions {
  const powerLevels: StateEvent<PowerLevelsStateEvent> | undefined =
    useAppSelector((state) =>
      selectRoomPowerLevelsEventByRoomId(state, roomId),
    );
  const roomCreate: StateEvent<StateEventCreateContent> | undefined =
    useAppSelector((state) => selectRoomCreateEventByRoomId(state, roomId));

  return calculateWhiteboardPermissions(
    powerLevels,
    roomCreate,
    userId,
    botUserId,
  );
}
