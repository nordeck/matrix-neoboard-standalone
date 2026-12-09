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
  RoomMemberStateEventContent,
  StateEvent,
} from '@matrix-widget-toolkit/api';
import { mockRoomMember } from '@nordeck/matrix-neoboard-react-sdk/src/lib/testUtils/matrixTestUtils';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ComponentType, PropsWithChildren, useState } from 'react';
import { Provider } from 'react-redux';
import { ReplaySubject, Subject } from 'rxjs';
import { beforeEach, describe, expect, it, Mock, vi } from 'vitest';
import { mockLoggedInApis } from '../../lib/testUtils';
import { LoggedInProvider } from '../../state';
import { createStore, initializeStore } from '../../store';
import {
  MockedStandaloneClient,
  mockStandaloneClient,
} from '../../toolkit/standalone/client/mockStandaloneClient';
import { BoardGetAccess } from './BoardGetAccess';

const roomId = '!room-id:example.com';
const userId = '@alice:example.com';

describe('<BoardGetAccess/>', () => {
  let onKnockRoom: Mock;
  let standaloneClient: MockedStandaloneClient;
  let eventsSubject: Subject<StateEvent<RoomMemberStateEventContent>>;
  let Wrapper: ComponentType<PropsWithChildren>;

  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    onKnockRoom = vi.fn();
    standaloneClient = mockStandaloneClient();
    eventsSubject = new ReplaySubject<
      StateEvent<RoomMemberStateEventContent>
    >();
    standaloneClient.eventsObservable.mockReturnValue(eventsSubject);

    const { standaloneApi, widgetApi, loggedInState } = mockLoggedInApis({
      userId,
      roomId,
      standaloneClient,
    });

    Wrapper = ({ children }: PropsWithChildren) => {
      const [store] = useState(() => {
        const store = createStore({
          standaloneApi,
          widgetApi,
        });
        initializeStore(store);
        return store;
      });

      return (
        <Provider store={store}>
          <LoggedInProvider loggedInState={loggedInState}>
            {children}
          </LoggedInProvider>
        </Provider>
      );
    };
  });

  it('should render without exploding', async () => {
    render(
      <BoardGetAccess
        roomId={roomId}
        roomName="Test Board"
        onKnockRoom={onKnockRoom}
      />,
      {
        wrapper: Wrapper,
      },
    );

    expect(
      screen.getByRole('heading', { name: 'Request access to the board:' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Test Board' }),
    ).toBeInTheDocument();

    expect(screen.getByRole('button', { name: 'Get access' })).toBeEnabled();
  });

  it('should get access', async () => {
    render(
      <BoardGetAccess
        roomId={roomId}
        roomName="Test Board"
        onKnockRoom={onKnockRoom}
      />,
      {
        wrapper: Wrapper,
      },
    );

    await userEvent.click(screen.getByRole('button', { name: 'Get access' }));

    expect(onKnockRoom).toHaveBeenCalled();
    expect(standaloneClient.knockRoom).toHaveBeenCalledWith(roomId);
    expect(screen.getByRole('button', { name: 'Get access' })).toBeDisabled();

    eventsSubject.next(
      mockRoomMember({
        state_key: userId,
        content: { membership: 'invite' },
      }),
    );

    await waitFor(() => {
      expect(standaloneClient.joinRoom).toHaveBeenCalledWith(roomId);
    });

    expect(standaloneClient.knockRoom).toHaveBeenCalledWith(roomId);

    expect(screen.getByRole('button', { name: 'Get access' })).toBeDisabled();
  });

  it('should handle errors when cannot knock', async () => {
    render(
      <BoardGetAccess
        roomId={roomId}
        roomName="Test Board"
        onKnockRoom={onKnockRoom}
      />,
      {
        wrapper: Wrapper,
      },
    );

    standaloneClient.knockRoom.mockRejectedValue(new Error());

    await userEvent.click(screen.getByRole('button', { name: 'Get access' }));

    expect(onKnockRoom).toHaveBeenCalled();
    expect(standaloneClient.knockRoom).toHaveBeenCalledWith(roomId);
    expect(screen.getByRole('button', { name: 'Get access' })).toBeEnabled();

    const alert = screen.getByRole('alert');
    expect(
      within(alert).getByText('Cannot access the board: knock failed.'),
    ).toBeInTheDocument();
  });

  it('should handle errors when can knock but cannot join', async () => {
    render(
      <BoardGetAccess
        roomId={roomId}
        roomName="Test Board"
        onKnockRoom={onKnockRoom}
      />,
      {
        wrapper: Wrapper,
      },
    );

    standaloneClient.joinRoom.mockRejectedValue(new Error());

    await userEvent.click(screen.getByRole('button', { name: 'Get access' }));

    expect(onKnockRoom).toHaveBeenCalled();
    expect(standaloneClient.knockRoom).toHaveBeenCalledWith(roomId);

    eventsSubject.next(
      mockRoomMember({
        state_key: userId,
        content: { membership: 'invite' },
      }),
    );

    await waitFor(() => {
      expect(standaloneClient.joinRoom).toHaveBeenCalledWith(roomId);
    });

    expect(standaloneClient.knockRoom).toHaveBeenCalledWith(roomId);

    const alert = screen.getByRole('alert');
    expect(
      within(alert).getByText('Cannot access the board: join failed.'),
    ).toBeInTheDocument();
  });
});
