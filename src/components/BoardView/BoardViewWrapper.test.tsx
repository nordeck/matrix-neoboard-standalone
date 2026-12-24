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
  MembershipState,
  RoomMemberStateEventContent,
  StateEvent,
} from '@matrix-widget-toolkit/api';
import {
  mockRoomMember,
  mockRoomName,
  mockWhiteboard,
} from '@nordeck/matrix-neoboard-react-sdk/src/lib/testUtils/matrixTestUtils';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ComponentType, PropsWithChildren, useState } from 'react';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router';
import { ReplaySubject } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { mockLoggedInApis } from '../../lib/testUtils';
import { LoggedInProvider } from '../../state';
import { createStore, initializeStore } from '../../store';
import {
  MockedStandaloneClient,
  mockStandaloneClient,
} from '../../toolkit/standalone/client/mockStandaloneClient';
import { RoomIdMockProvider } from '../RoomIdProvider';
import { BoardViewWrapper } from './BoardViewWrapper';

vi.mock('./BoardView', () => ({
  BoardView: () => <div>Board View</div>,
}));

const roomId = '!room-id:example.com';
const userId = '@alice:example.com';

let standaloneClient: MockedStandaloneClient;
let eventsSubject: ReplaySubject<StateEvent<RoomMemberStateEventContent>>;

describe('<BoardViewWrapper />', () => {
  let Wrapper: ComponentType<PropsWithChildren<{}>>;
  let initializeStorePromise: Promise<void>;

  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();

    standaloneClient = mockStandaloneClient();
    eventsSubject = new ReplaySubject();
    standaloneClient.eventsObservable.mockReturnValue(eventsSubject);
    const { standaloneApi, widgetApi, loggedInState } = mockLoggedInApis({
      userId,
      roomId,
      standaloneClient,
    });

    Wrapper = ({ children }) => {
      const [store] = useState(() => {
        const store = createStore({
          standaloneApi,
          widgetApi,
        });
        initializeStorePromise = initializeStore(store);
        return store;
      });

      return (
        <Provider store={store}>
          <MemoryRouter>
            <LoggedInProvider loggedInState={loggedInState}>
              <RoomIdMockProvider value={{ roomId }}>
                {children}
              </RoomIdMockProvider>
            </LoggedInProvider>
          </MemoryRouter>
        </Provider>
      );
    };
  });

  it('should render board not found if not invited', async () => {
    render(<BoardViewWrapper />, { wrapper: Wrapper });

    expect(await screen.findByText('Board not found')).toBeInTheDocument();
  });

  it('should render BoardView when whiteboard exists', async () => {
    standaloneClient.receiveStateEvents.mockImplementation((eventType) => {
      if (eventType === 'm.room.name') {
        return Promise.resolve([mockRoomName()]);
      }

      if (eventType === 'net.nordeck.whiteboard') {
        return Promise.resolve([mockWhiteboard()]);
      }

      return Promise.resolve([]);
    });

    render(<BoardViewWrapper />, { wrapper: Wrapper });

    expect(await screen.findByText('Board View')).toBeInTheDocument();
  });

  it('should render board invite', async () => {
    standaloneClient.receiveStateEvents.mockImplementation((eventType) => {
      if (eventType === 'm.room.name') {
        return Promise.resolve([mockRoomName()]);
      }

      if (eventType === 'm.room.member') {
        return Promise.resolve([
          mockRoomMember({
            state_key: userId,
            content: {
              membership: 'invite',
            },
          }),
        ]);
      }

      return Promise.resolve([]);
    });

    render(<BoardViewWrapper />, { wrapper: Wrapper });

    expect(
      await screen.findByText(/You have been invited to the following board/),
    ).toBeInTheDocument();
  });

  it('should render board no access if invite was declined', async () => {
    const key = `neoboard-declined-rooms-${userId}`;
    localStorage.setItem(key, JSON.stringify([roomId]));

    render(<BoardViewWrapper />, { wrapper: Wrapper });

    expect(await screen.findByText("Can't access board")).toBeInTheDocument();
  });

  it('should render board invite if invite was declined and invited again', async () => {
    const key = `neoboard-declined-rooms-${userId}`;
    localStorage.setItem(key, JSON.stringify([roomId]));

    standaloneClient.receiveStateEvents.mockImplementation((eventType) => {
      if (eventType === 'm.room.name') {
        return Promise.resolve([mockRoomName()]);
      }

      if (eventType === 'm.room.member') {
        return Promise.resolve([
          mockRoomMember({
            state_key: userId,
            content: {
              membership: 'invite',
            },
          }),
        ]);
      }

      return Promise.resolve([]);
    });

    render(<BoardViewWrapper />, { wrapper: Wrapper });

    expect(
      await screen.findByText(/You have been invited to the following board/),
    ).toBeInTheDocument();
  });

  it.each<MembershipState>(['leave', 'knock'])(
    'should render board get access if room summary join_rule is knock and membership is %s',
    async (membership) => {
      standaloneClient.getRoomSummary.mockResolvedValue({
        join_rule: 'knock',
        membership,
        name: 'Test Board',
      });

      render(<BoardViewWrapper />, { wrapper: Wrapper });

      expect(
        await screen.findByRole('heading', {
          name: 'Request access to the board:',
        }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole('heading', { name: 'Test Board' }),
      ).toBeInTheDocument();
    },
  );

  it('should keep rendering board get access view when knock and invited', async () => {
    standaloneClient.getRoomSummary.mockResolvedValue({
      join_rule: 'knock',
      membership: 'leave',
      name: 'Test Board',
    });

    render(<BoardViewWrapper />, { wrapper: Wrapper });

    await userEvent.click(
      await screen.findByRole('button', { name: 'Get access' }),
    );

    eventsSubject.next(
      mockRoomMember({
        state_key: userId,
        content: { membership: 'invite' },
      }),
    );

    await waitFor(() => {
      expect(standaloneClient.joinRoom).toHaveBeenCalledWith(roomId);
    });

    expect(
      screen.queryByText(/You have been invited to the following board/),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Request access to the board:' }),
    ).toBeInTheDocument();
    expect(screen.queryByText('Board not found')).not.toBeInTheDocument();
    expect(standaloneClient.getRoomSummary).toHaveBeenCalledTimes(1);
  });

  it('should keep rendering board get access view when membership is knock and invited', async () => {
    standaloneClient.getRoomSummary.mockResolvedValue({
      join_rule: 'knock',
      membership: 'knock',
      name: 'Test Board',
    });

    render(<BoardViewWrapper />, { wrapper: Wrapper });

    await initializeStorePromise;

    eventsSubject.next(
      mockRoomMember({
        state_key: userId,
        content: { membership: 'invite' },
      }),
    );

    await waitFor(() => {
      expect(standaloneClient.joinRoom).toHaveBeenCalledWith(roomId);
    });

    expect(
      screen.queryByText(/You have been invited to the following board/),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Request access to the board:' }),
    ).toBeInTheDocument();
    expect(screen.queryByText('Board not found')).not.toBeInTheDocument();
    expect(standaloneClient.getRoomSummary).toHaveBeenCalledTimes(1);
  });
});
