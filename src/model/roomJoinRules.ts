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
import Joi from 'joi';
import { isValidEvent } from './validation';

export const STATE_EVENT_ROOM_JOIN_RULES = 'm.room.join_rules';

export type JoinRule =
  | 'public'
  | 'invite'
  | 'knock'
  | 'restricted'
  | 'knock_restricted';

export type AllowCondition = {
  type: string;
  room_id?: string;
};

export type RoomJoinRules = {
  join_rule: JoinRule;
  allow?: AllowCondition[];
};

const allowConditionSchema = Joi.object<AllowCondition, true>({
  type: Joi.string().required(),
  room_id: Joi.string().pattern(new RegExp('^!')).required(),
}).unknown();

const roomJoinRulesSchema = Joi.object<RoomJoinRules>({
  join_rule: Joi.string()
    .valid('public', 'invite', 'knock', 'restricted', 'knock_restricted')
    .required(),
  allow: Joi.array().items(allowConditionSchema).optional(),
})
  .unknown()
  .required();

/**
 * Validates that `event` has a valid structure for a {@link RoomJoinRules}.
 * @param event - The event to validate.
 * @returns True, if the event is valid.
 */
export function isValidRoomJoinRulesEvent(
  event: StateEvent<unknown>,
): event is StateEvent<RoomJoinRules> {
  return isValidEvent(event, STATE_EVENT_ROOM_JOIN_RULES, roomJoinRulesSchema);
}
