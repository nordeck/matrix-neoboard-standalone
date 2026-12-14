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
import { StateEvent } from '@matrix-widget-toolkit/api';
import { RoomJoinRules } from '../../model';

export function mockRoomJoinRules({
  sender = '@user-id:example.com',
  content,
}: {
  sender?: string;
  content?: Partial<RoomJoinRules>;
} = {}): StateEvent<RoomJoinRules> {
  return {
    type: 'm.room.join_rules',
    sender,
    content: {
      join_rule: 'invite',
      ...content,
    },
    state_key: '',
    origin_server_ts: 0,
    event_id: '$event-id-0',
    room_id: '!room-id:example.com',
  };
}
