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
import { afterEach, beforeEach, describe, expect, it, Mock, vi } from 'vitest';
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
  let unsubscribe: Mock<() => void>;

  beforeEach(() => {
    standaloneClient = mockStandaloneClient();

    store = createStore({
      standaloneApi: new StandaloneApiImpl(standaloneClient),
      widgetApi: {} as never,
    });

    unsubscribe = vi.fn();
    const originalSubscribe = store.subscribe;
    vi.spyOn(store, 'subscribe').mockImplementation((listener) => {
      unsubscribe.mockImplementation(originalSubscribe(listener));
      return unsubscribe;
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('should return immediately if value is in the store', async () => {
    const roomMember = mockRoomMemberEvents(standaloneClient);

    const subscription = store.dispatch(
      roomMemberApi.endpoints.getRoomMembersAll.initiate(),
    );
    await subscription;

    await expect(waitForSelector(store, selectMember)).resolves.toEqual(
      roomMember,
    );

    expect(store.subscribe).not.toHaveBeenCalled();

    subscription.unsubscribe();
  });

  it('should not start a timer if value is in the store', async () => {
    const roomMember = mockRoomMemberEvents(standaloneClient);

    const subscription = store.dispatch(
      roomMemberApi.endpoints.getRoomMembersAll.initiate(),
    );
    await subscription;

    vi.useFakeTimers();

    await expect(
      waitForSelector(store, selectMember, { timeout: 1_000 }),
    ).resolves.toEqual(roomMember);

    expect(vi.getTimerCount()).toBe(0);
    expect(store.subscribe).not.toHaveBeenCalled();

    subscription.unsubscribe();
  });

  it('should wait for the value to be in the store', async () => {
    const roomMember = mockRoomMemberEvents(standaloneClient);

    const promise = waitForSelector(store, selectMember);

    const subscription = store.dispatch(
      roomMemberApi.endpoints.getRoomMembersAll.initiate(),
    );

    await expect(promise).resolves.toEqual(roomMember);
    expect(unsubscribe).toHaveBeenCalledTimes(1);

    subscription.unsubscribe();
  });

  it('should resolve with the value if it arrives before the timeout', async () => {
    const roomMember = mockRoomMemberEvents(standaloneClient);

    const promise = waitForSelector(store, selectMember, { timeout: 1_000 });

    const subscription = store.dispatch(
      roomMemberApi.endpoints.getRoomMembersAll.initiate(),
    );

    await expect(promise).resolves.toEqual(roomMember);
    expect(unsubscribe).toHaveBeenCalledTimes(1);

    subscription.unsubscribe();
  });

  it('should resolve with undefined on timeout', async () => {
    vi.useFakeTimers();

    const promise = waitForSelector(store, selectMember, { timeout: 1_000 });

    await vi.advanceTimersByTimeAsync(999);
    expect(unsubscribe).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(1);

    await expect(promise).resolves.toBeUndefined();
    expect(unsubscribe).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
  });
});

function mockRoomMemberEvents(standaloneClient: MockedStandaloneClient) {
  const roomMember = mockRoomMember();

  standaloneClient.receiveStateEvents.mockImplementation((eventType) =>
    Promise.resolve(eventType === 'm.room.member' ? [roomMember] : []),
  );

  return roomMember;
}
