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
import { baseApi as neoboardBaseApi } from '@nordeck/matrix-neoboard-react-sdk';
import { createEntityAdapter, EntityState } from '@reduxjs/toolkit';
import { Symbols } from 'matrix-widget-api';
import { bufferTime, filter } from 'rxjs';
import {
  isValidRoomJoinRulesEvent,
  RoomJoinRules,
  STATE_EVENT_ROOM_JOIN_RULES,
} from '../../model';
import { RootState, ThunkExtraArgument } from '../store';

const roomJoinRulesEventEntityAdapter = createEntityAdapter({
  selectId: (event: StateEvent<RoomJoinRules>) => event.room_id,
});

const adapterInitialState = roomJoinRulesEventEntityAdapter.getInitialState();

export const roomJoinRulesApi = neoboardBaseApi.injectEndpoints({
  endpoints: (builder) => ({
    getAllRoomJoinRulesEvents: builder.query<
      EntityState<StateEvent<RoomJoinRules>, string>,
      void
    >({
      queryFn: async (_, { extra }) => {
        const standaloneApi = await (extra as ThunkExtraArgument).standaloneApi;

        const events = await standaloneApi.client.receiveStateEvents(
          STATE_EVENT_ROOM_JOIN_RULES,
          { roomIds: Symbols.AnyRoom },
        );

        return {
          data: roomJoinRulesEventEntityAdapter.upsertMany(
            adapterInitialState,
            events.filter(isValidRoomJoinRulesEvent),
          ),
        };
      },

      async onCacheEntryAdded(
        _,
        { cacheDataLoaded, cacheEntryRemoved, extra, updateCachedData },
      ) {
        const standaloneApi = await (extra as ThunkExtraArgument).standaloneApi;

        // wait until first data is cached
        await cacheDataLoaded;

        const subscription = standaloneApi
          .observeStateEvents(STATE_EVENT_ROOM_JOIN_RULES, {
            roomIds: Symbols.AnyRoom,
          })
          .pipe(
            filter(isValidRoomJoinRulesEvent),
            bufferTime(100),
            filter((list) => list.length > 0),
          )
          .subscribe((events) => {
            updateCachedData((state) => {
              roomJoinRulesEventEntityAdapter.upsertMany(state, events);
            });
          });

        // wait until subscription is cancelled
        await cacheEntryRemoved;

        subscription.unsubscribe();
      },
    }),
  }),
});

const getRoomJoinRulesEventsSelectors =
  roomJoinRulesApi.endpoints.getAllRoomJoinRulesEvents.select();
export const { selectById: selectRoomJoinRulesById } =
  roomJoinRulesEventEntityAdapter.getSelectors((rootState: RootState) => {
    return (
      getRoomJoinRulesEventsSelectors(rootState).data ?? adapterInitialState
    );
  });
