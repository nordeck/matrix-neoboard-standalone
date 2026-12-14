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

import { MembershipState, StateEvent } from '@matrix-widget-toolkit/api';
import { getEnvironment } from '@matrix-widget-toolkit/mui';
import {
  mockPowerLevelsEvent,
  mockRoomMember,
  mockRoomVersion12CreateEvent,
} from '@nordeck/matrix-neoboard-react-sdk/src/lib/testUtils/matrixTestUtils';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ComponentType, PropsWithChildren, useState } from 'react';
import { Provider } from 'react-redux';
import { ReplaySubject, Subject } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { mockLoggedInApis } from '../../lib/testUtils';
import { mockRoomJoinRules } from '../../lib/testUtils/matrixTestUtils';
import { JoinRule } from '../../model';
import { LoggedInProvider } from '../../state';
import { createStore, initializeStore } from '../../store';
import {
  MockedStandaloneClient,
  mockStandaloneClient,
} from '../../toolkit/standalone/client/mockStandaloneClient';
import { AccessSelect } from './AccessSelect';

vi.mock('@matrix-widget-toolkit/mui', async () => ({
  ...(await vi.importActual('@matrix-widget-toolkit/mui')),
  getEnvironment: vi.fn(),
}));

beforeEach(() => {
  vi.mocked(getEnvironment).mockImplementation((name, defaultValue) => {
    switch (name) {
      case 'REACT_APP_BOT_USER_ID':
        return '@neoboard-bot:example.com';
      default:
        return defaultValue;
    }
  });
});

const roomId = '!room-id:example.com';
const userId = '@alice:example.com';

describe('<AccessSelect/>', () => {
  let standaloneClient: MockedStandaloneClient;
  let eventsSubject: Subject<StateEvent>;
  let Wrapper: ComponentType<PropsWithChildren>;

  beforeEach(() => {
    standaloneClient = mockStandaloneClient();
    eventsSubject = new ReplaySubject<StateEvent>();
    standaloneClient.eventsObservable.mockReturnValue(eventsSubject);

    standaloneClient.receiveStateEvents.mockImplementation((eventType) => {
      if (eventType === 'm.room.join_rules') {
        return Promise.resolve([mockRoomJoinRules()]);
      }

      if (eventType === 'm.room.create') {
        return Promise.resolve([mockRoomVersion12CreateEvent()]);
      }

      if (eventType === 'm.room.power_levels') {
        return Promise.resolve([
          mockPowerLevelsEvent({
            content: {
              users: {
                [userId]: 50,
              },
              users_default: 0,
            },
          }),
        ]);
      }

      return Promise.resolve([]);
    });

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
    render(<AccessSelect roomId={roomId} />, { wrapper: Wrapper });

    expect(
      await screen.findByRole('combobox', { name: 'Access type' }),
    ).toHaveTextContent('Private');
  });

  it.each<JoinRule>(['restricted', 'knock_restricted'])(
    'should not render if room join rule is %s',
    async (joinRule) => {
      render(<AccessSelect roomId={roomId} />, { wrapper: Wrapper });

      const combobox = await screen.findByRole('combobox', {
        name: 'Access type',
      });
      expect(combobox).toHaveTextContent('Private');

      eventsSubject.next(
        mockRoomJoinRules({
          content: {
            join_rule: joinRule,
          },
        }),
      );

      await waitFor(() => expect(combobox).not.toBeInTheDocument());
    },
  );

  it('should not render if no bot user id is configured', async () => {
    const { rerender } = render(<AccessSelect roomId={roomId} />, {
      wrapper: Wrapper,
    });
    const combobox = await screen.findByRole('combobox', {
      name: 'Access type',
    });

    vi.mocked(getEnvironment).mockImplementation(
      (_, defaultValue) => defaultValue,
    );
    rerender(<AccessSelect roomId={roomId} />);

    expect(combobox).not.toBeInTheDocument();
  });

  it('should not render if cannot change access because of no power to change join_rule', async () => {
    render(<AccessSelect roomId={roomId} />, { wrapper: Wrapper });

    const combobox = await screen.findByRole('combobox', {
      name: 'Access type',
    });
    expect(combobox).toHaveTextContent('Private');

    eventsSubject.next(
      mockPowerLevelsEvent({
        content: {
          users: {
            '@alice:example.com': 0,
          },
        },
      }),
    );

    await waitFor(() => expect(combobox).not.toBeInTheDocument());
  });

  it('should not render if cannot change access because of no power to invite', async () => {
    render(<AccessSelect roomId={roomId} />, { wrapper: Wrapper });

    const combobox = await screen.findByRole('combobox', {
      name: 'Access type',
    });
    expect(combobox).toHaveTextContent('Private');

    eventsSubject.next(
      mockPowerLevelsEvent({
        content: {
          users: {
            '@alice:example.com': 50,
          },
          invite: 100,
        },
      }),
    );

    await waitFor(() => expect(combobox).not.toBeInTheDocument());
  });

  it('should not render if cannot change access because of no power to kick bot', async () => {
    render(<AccessSelect roomId={roomId} />, { wrapper: Wrapper });

    const combobox = await screen.findByRole('combobox', {
      name: 'Access type',
    });
    expect(combobox).toHaveTextContent('Private');

    eventsSubject.next(
      mockPowerLevelsEvent({
        content: {
          users: {
            '@alice:example.com': 50,
            '@neoboard-bot:example.com': 50,
          },
          kick: 50,
        },
      }),
    );

    await waitFor(() => expect(combobox).not.toBeInTheDocument());
  });

  it('should change access to anyone and invite bot', async () => {
    render(<AccessSelect roomId={roomId} />, { wrapper: Wrapper });

    expect(
      await screen.findByRole('combobox', { name: 'Access type' }),
    ).toHaveTextContent('Private');

    await userEvent.click(
      screen.getByRole('combobox', { name: 'Access type' }),
    );
    await userEvent.click(screen.getByRole('option', { name: 'Anyone' }));

    await waitFor(() => {
      expect(standaloneClient.sendStateEvent).toHaveBeenCalledWith(
        'm.room.join_rules',
        '',
        {
          join_rule: 'knock',
        },
        roomId,
      );
    });
    expect(standaloneClient.invite).toHaveBeenCalledWith(
      roomId,
      '@neoboard-bot:example.com',
    );
  });

  it.each<MembershipState>(['invite', 'join'])(
    'should change access to anyone and not invite bot if bot has membership %s',
    async (membership) => {
      standaloneClient.receiveStateEvents.mockImplementation((eventType) => {
        if (eventType === 'm.room.join_rules') {
          return Promise.resolve([mockRoomJoinRules()]);
        }

        if (eventType === 'm.room.create') {
          return Promise.resolve([mockRoomVersion12CreateEvent()]);
        }

        if (eventType === 'm.room.power_levels') {
          return Promise.resolve([
            mockPowerLevelsEvent({
              content: {
                users: {
                  '@alice:example.com': 50,
                },
                users_default: 0,
              },
            }),
          ]);
        }

        if (eventType === 'm.room.member') {
          return Promise.resolve([
            mockRoomMember({
              state_key: '@neoboard-bot:example.com',
              content: {
                membership,
              },
            }),
          ]);
        }

        return Promise.resolve([]);
      });

      render(<AccessSelect roomId={roomId} />, { wrapper: Wrapper });

      expect(
        await screen.findByRole('combobox', { name: 'Access type' }),
      ).toHaveTextContent('Private');

      await userEvent.click(
        screen.getByRole('combobox', { name: 'Access type' }),
      );
      await userEvent.click(screen.getByRole('option', { name: 'Anyone' }));

      expect(standaloneClient.sendStateEvent).toHaveBeenCalledWith(
        'm.room.join_rules',
        '',
        {
          join_rule: 'knock',
        },
        roomId,
      );
      expect(standaloneClient.invite).not.toHaveBeenCalledWith(
        roomId,
        '@neoboard-bot:example.com',
      );
    },
  );

  it.each<MembershipState>(['invite', 'join'])(
    'should change access to private and kick bot if bot has membership %s',
    async (membership) => {
      standaloneClient.receiveStateEvents.mockImplementation((eventType) => {
        if (eventType === 'm.room.join_rules') {
          return Promise.resolve([
            mockRoomJoinRules({
              content: { join_rule: 'knock' },
            }),
          ]);
        }

        if (eventType === 'm.room.create') {
          return Promise.resolve([mockRoomVersion12CreateEvent()]);
        }

        if (eventType === 'm.room.power_levels') {
          return Promise.resolve([
            mockPowerLevelsEvent({
              content: {
                users: {
                  '@alice:example.com': 50,
                },
                users_default: 0,
              },
            }),
          ]);
        }

        if (eventType === 'm.room.member') {
          return Promise.resolve([
            mockRoomMember({
              state_key: '@neoboard-bot:example.com',
              content: {
                membership,
              },
            }),
          ]);
        }

        return Promise.resolve([]);
      });

      render(<AccessSelect roomId={roomId} />, { wrapper: Wrapper });

      expect(
        await screen.findByRole('combobox', { name: 'Access type' }),
      ).toHaveTextContent('Anyone');

      await userEvent.click(
        screen.getByRole('combobox', { name: 'Access type' }),
      );
      await userEvent.click(screen.getByRole('option', { name: 'Private' }));

      await waitFor(() => {
        expect(standaloneClient.sendStateEvent).toHaveBeenCalledWith(
          'm.room.join_rules',
          '',
          {
            join_rule: 'invite',
          },
          roomId,
        );
      });
      expect(standaloneClient.kick).toHaveBeenCalledWith(
        roomId,
        '@neoboard-bot:example.com',
      );
    },
  );

  it.each<MembershipState>(['leave', 'ban'])(
    'should change access to private and not kick bot if bot has membership %s',
    async (membership) => {
      standaloneClient.receiveStateEvents.mockImplementation((eventType) => {
        if (eventType === 'm.room.join_rules') {
          return Promise.resolve([
            mockRoomJoinRules({
              content: { join_rule: 'knock' },
            }),
          ]);
        }

        if (eventType === 'm.room.create') {
          return Promise.resolve([mockRoomVersion12CreateEvent()]);
        }

        if (eventType === 'm.room.power_levels') {
          return Promise.resolve([
            mockPowerLevelsEvent({
              content: {
                users: {
                  '@alice:example.com': 50,
                },
                users_default: 0,
              },
            }),
          ]);
        }

        if (eventType === 'm.room.member') {
          return Promise.resolve([
            mockRoomMember({
              state_key: '@neoboard-bot:example.com',
              content: {
                membership,
              },
            }),
          ]);
        }

        return Promise.resolve([]);
      });

      render(<AccessSelect roomId={roomId} />, { wrapper: Wrapper });

      expect(
        await screen.findByRole('combobox', { name: 'Access type' }),
      ).toHaveTextContent('Anyone');

      await userEvent.click(
        screen.getByRole('combobox', { name: 'Access type' }),
      );
      await userEvent.click(screen.getByRole('option', { name: 'Private' }));

      expect(standaloneClient.sendStateEvent).toHaveBeenCalledWith(
        'm.room.join_rules',
        '',
        {
          join_rule: 'invite',
        },
        roomId,
      );
      expect(standaloneClient.kick).not.toHaveBeenCalledWith(
        roomId,
        '@neoboard-bot:example.com',
      );
    },
  );

  it('should change access to private and not kick bot if not in the room', async () => {
    standaloneClient.receiveStateEvents.mockImplementation((eventType) => {
      if (eventType === 'm.room.join_rules') {
        return Promise.resolve([
          mockRoomJoinRules({
            content: { join_rule: 'knock' },
          }),
        ]);
      }

      if (eventType === 'm.room.create') {
        return Promise.resolve([mockRoomVersion12CreateEvent()]);
      }

      if (eventType === 'm.room.power_levels') {
        return Promise.resolve([
          mockPowerLevelsEvent({
            content: {
              users: {
                '@alice:example.com': 50,
              },
              users_default: 0,
            },
          }),
        ]);
      }

      return Promise.resolve([]);
    });

    render(<AccessSelect roomId={roomId} />, { wrapper: Wrapper });

    expect(
      await screen.findByRole('combobox', { name: 'Access type' }),
    ).toHaveTextContent('Anyone');

    await userEvent.click(
      screen.getByRole('combobox', { name: 'Access type' }),
    );
    await userEvent.click(screen.getByRole('option', { name: 'Private' }));

    expect(standaloneClient.sendStateEvent).toHaveBeenCalledWith(
      'm.room.join_rules',
      '',
      {
        join_rule: 'invite',
      },
      roomId,
    );
    expect(standaloneClient.kick).not.toHaveBeenCalled();
  });
});
