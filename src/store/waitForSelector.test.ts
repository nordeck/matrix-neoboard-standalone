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

import { mockRoomMember } from '@nordeck/matrix-neoboard-react-sdk/src/lib/testUtils/matrixTestUtils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { StandaloneApiImpl } from '../toolkit/standalone';
import {
  MockedStandaloneClient,
  mockStandaloneClient,
} from '../toolkit/standalone/client/mockStandaloneClient';
import { makeSelectMembership, roomMemberApi } from './api';
import { createStore, StoreType } from './store';
import { waitForSelector } from './waitForSelector';

const selectMember = makeSelectMembership(
  '@user-alice:example.com',
  '!room-id:example.com',
  'join',
);

describe('waitForSelector', () => {
  let standaloneClient: MockedStandaloneClient;
  let store: StoreType;

  beforeEach(() => {
    standaloneClient = mockStandaloneClient();

    store = createStore({
      standaloneApi: new StandaloneApiImpl(standaloneClient),
      widgetApi: {} as never,
    });
  });

  it('should return immediately if value is in the store', async () => {
    const roomMember = mockRoomMember();

    standaloneClient.receiveStateEvents.mockImplementation((eventType) =>
      Promise.resolve(eventType === 'm.room.member' ? [roomMember] : []),
    );

    const subscription = store.dispatch(
      roomMemberApi.endpoints.getRoomMembersAll.initiate(),
    );

    await subscription;

    const subscribeSpy = vi.spyOn(store, 'subscribe');

    await expect(waitForSelector(store, selectMember)).resolves.toEqual(
      roomMember,
    );

    expect(subscribeSpy).not.toHaveBeenCalled();

    subscription.unsubscribe();
  });

  it('should wait for the value to be in the store', async () => {
    const roomMember = mockRoomMember();

    standaloneClient.receiveStateEvents.mockImplementation((eventType) =>
      Promise.resolve(eventType === 'm.room.member' ? [roomMember] : []),
    );

    const promise = waitForSelector(store, selectMember);

    const subscription = store.dispatch(
      roomMemberApi.endpoints.getRoomMembersAll.initiate(),
    );

    await expect(promise).resolves.toEqual(roomMember);

    subscription.unsubscribe();
  });
});
