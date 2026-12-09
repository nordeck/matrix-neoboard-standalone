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
import { describe, expect, it } from 'vitest';
import { isValidRoomJoinRulesEvent, RoomJoinRules } from './roomJoinRules';

const joinRulesEvent: StateEvent<RoomJoinRules> = {
  content: {
    join_rule: 'invite',
  },
  event_id: '$event-id',
  origin_server_ts: 0,
  room_id: '!room-id:example.com',
  sender: '@user-id:example.com',
  state_key: '',
  type: 'm.room.join_rules',
};

describe('isValidRoomJoinRulesEvent', () => {
  it('should accept event', () => {
    expect(isValidRoomJoinRulesEvent(joinRulesEvent)).toEqual(true);
  });

  it.each(['public', 'knock', 'invite', 'restricted', 'knock_restricted'])(
    'should permit join rule %s',
    (joinRule) => {
      expect(
        isValidRoomJoinRulesEvent({
          ...joinRulesEvent,
          content: { join_rule: joinRule },
        }),
      ).toEqual(true);
    },
  );

  it.each(['restricted', 'knock_restricted'])(
    'should accept %s join rule with allow conditions',
    (joinRule) => {
      expect(
        isValidRoomJoinRulesEvent({
          ...joinRulesEvent,
          content: {
            join_rule: joinRule,
            allow: [
              { type: 'm.room_membership', room_id: '!space-id:example.com' },
              { type: 'm.room_membership', room_id: '!other-room-id' },
            ],
          },
        }),
      ).toEqual(true);
    },
  );

  it.each(['restricted', 'knock_restricted'])(
    'should accept %s join rule with empty allow condition',
    (joinRule) => {
      expect(
        isValidRoomJoinRulesEvent({
          ...joinRulesEvent,
          content: {
            join_rule: joinRule,
            allow: [],
          },
        }),
      ).toEqual(true);
    },
  );

  it('should permit additional properties', () => {
    expect(
      isValidRoomJoinRulesEvent({
        ...joinRulesEvent,
        content: {
          join_rule: 'restricted',
          additionalProperty: true,
          allow: [
            {
              type: 'm.room_membership',
              room_id: '!space-id:example.com',
              additionalProperty: true,
            },
          ],
        },
      }),
    ).toEqual(true);
  });

  it('should deny wrong event type', () => {
    expect(
      isValidRoomJoinRulesEvent({
        ...joinRulesEvent,
        type: 'another-type',
      }),
    ).toEqual(false);
  });

  it.each<object>([
    { content: undefined },
    { content: 23 },
    { content: {} },
    { content: { join_rule: undefined } },
    { content: { join_rule: 23 } },
    { content: { join_rule: 'unknown-rule' } },
    { content: { join_rule: 'restricted', allow: null } },
    { content: { join_rule: 'restricted', allow: 'string' } },
    { content: { join_rule: 'restricted', allow: [23] } },
    { content: { join_rule: 'restricted', allow: [{}] } },
    {
      content: {
        join_rule: 'restricted',
        allow: [{ type: 23, room_id: '!room-id' }],
      },
    },
    {
      content: {
        join_rule: 'restricted',
        allow: [{ type: 'm.room_membership' }],
      },
    },
    {
      content: {
        join_rule: 'restricted',
        allow: [{ type: 'm.room_membership', room_id: 23 }],
      },
    },
    {
      content: {
        join_rule: 'restricted',
        allow: [{ type: 'm.room_membership', room_id: 'room-id' }],
      },
    },
  ])('should deny event with patch %j', (patch: object) => {
    expect(
      isValidRoomJoinRulesEvent({
        ...joinRulesEvent,
        ...patch,
      }),
    ).toEqual(false);
  });
});
