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
import { JoinRule, RoomJoinRules } from '../../model';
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
const botUserId = '@neoboard-bot:example.com';

describe('<AccessSelect/>', () => {
  let standaloneClient: MockedStandaloneClient;
  let eventsSubject: Subject<StateEvent>;
  let Wrapper: ComponentType<PropsWithChildren>;

  beforeEach(() => {
    standaloneClient = mockStandaloneClient();
    eventsSubject = new ReplaySubject<StateEvent>();
    standaloneClient.eventsObservable.mockReturnValue(eventsSubject);

    mockReceiveStateEvents(standaloneClient);
    standaloneClient.sendStateEvent.mockImplementation(
      async (eventType, _stateKey, content, _roomId: string) => {
        if (eventType === 'm.room.join_rules') {
          const event = mockRoomJoinRules({
            content: content as RoomJoinRules,
          });
          eventsSubject.next(event);
        }
        return '$event-id';
      },
    );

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

  it('should render private access if room join rule is invite', async () => {
    render(<AccessSelect roomId={roomId} />, { wrapper: Wrapper });

    expect(
      await screen.findByRole('combobox', { name: 'Access type' }),
    ).toHaveTextContent('Private');
  });

  it.each<MembershipState>(['invite', 'join'])(
    'should render anyone access if room join rule is knock and bot has membership %s',
    async (membership) => {
      mockReceiveStateEvents(standaloneClient, {
        joinRule: 'knock',
        botMembership: membership,
      });

      render(<AccessSelect roomId={roomId} />, { wrapper: Wrapper });

      expect(
        await screen.findByRole('combobox', { name: 'Access type' }),
      ).toHaveTextContent('Anyone');
    },
  );

  it.each<JoinRule>(['restricted', 'knock_restricted', 'public'])(
    'should render custom access if room join rule is %s',
    async (joinRule) => {
      mockReceiveStateEvents(standaloneClient, {
        joinRule,
      });

      render(<AccessSelect roomId={roomId} />, { wrapper: Wrapper });

      const combobox = await screen.findByRole('combobox', {
        name: 'Access type',
      });
      expect(combobox).toHaveTextContent('Custom');
    },
  );

  it.each<MembershipState>(['leave', 'ban'])(
    'should render custom access if room join rule is knock and bot has membership %s',
    async (membership) => {
      mockReceiveStateEvents(standaloneClient, {
        joinRule: 'knock',
        botMembership: membership,
      });

      render(<AccessSelect roomId={roomId} />, { wrapper: Wrapper });

      const combobox = await screen.findByRole('combobox', {
        name: 'Access type',
      });
      expect(combobox).toHaveTextContent('Custom');
    },
  );

  it('should render custom access if room join rule is knock and bot has no membership', async () => {
    mockReceiveStateEvents(standaloneClient, {
      joinRule: 'knock',
    });

    render(<AccessSelect roomId={roomId} />, { wrapper: Wrapper });

    const combobox = await screen.findByRole('combobox', {
      name: 'Access type',
    });
    expect(combobox).toHaveTextContent('Custom');
  });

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

  it('should render disabled if cannot change access because of no power to change join_rule', async () => {
    render(<AccessSelect roomId={roomId} />, { wrapper: Wrapper });

    const combobox = await screen.findByRole('combobox', {
      name: 'Access type',
    });
    expect(combobox).toHaveTextContent('Private');

    eventsSubject.next(
      mockPowerLevelsEvent({
        content: {
          users: {
            [userId]: 0,
          },
        },
      }),
    );

    await waitFor(() =>
      expect(combobox).toHaveAttribute('aria-disabled', 'true'),
    );
  });

  it.each(['invite', 'kick', 'ban'] as const)(
    'should render disabled if cannot change access because of no power to %s',
    async (command) => {
      render(<AccessSelect roomId={roomId} />, { wrapper: Wrapper });

      const combobox = await screen.findByRole('combobox', {
        name: 'Access type',
      });
      expect(combobox).toHaveTextContent('Private');

      eventsSubject.next(
        mockPowerLevelsEvent({
          content: {
            users: {
              [userId]: 50,
            },
            users_default: 0,
            [command]: 100,
          },
        }),
      );

      await waitFor(() =>
        expect(combobox).toHaveAttribute('aria-disabled', 'true'),
      );
    },
  );

  it.each(['kick', 'ban'] as const)(
    'should render disabled if cannot change access because of no power to %s bot',
    async (command) => {
      render(<AccessSelect roomId={roomId} />, { wrapper: Wrapper });

      const combobox = await screen.findByRole('combobox', {
        name: 'Access type',
      });
      expect(combobox).toHaveTextContent('Private');

      eventsSubject.next(
        mockPowerLevelsEvent({
          content: {
            users: {
              [userId]: 50,
              [botUserId]: 50,
            },
            [command]: 50,
          },
        }),
      );

      await waitFor(() =>
        expect(combobox).toHaveAttribute('aria-disabled', 'true'),
      );
    },
  );

  it('should change access from private to anyone and invite bot', async () => {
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
    expect(standaloneClient.invite).toHaveBeenCalledWith(roomId, botUserId);
  });

  it('should change access from private to anyone and unban and invite bot', async () => {
    mockReceiveStateEvents(standaloneClient, { botMembership: 'ban' });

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
    expect(standaloneClient.unban).toHaveBeenCalledWith(roomId, botUserId);
    expect(standaloneClient.invite).toHaveBeenCalledWith(roomId, botUserId);
  });

  it.each<MembershipState>(['invite', 'join'])(
    'should change access from private to anyone and not invite bot if bot has membership %s',
    async (membership) => {
      mockReceiveStateEvents(standaloneClient, { botMembership: membership });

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
        botUserId,
      );
    },
  );

  it.each<MembershipState>(['invite', 'join'])(
    'should change access from anyone to private and kick bot if bot has membership %s',
    async (membership) => {
      mockReceiveStateEvents(standaloneClient, {
        joinRule: 'knock',
        botMembership: membership,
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
      expect(standaloneClient.kick).toHaveBeenCalledWith(roomId, botUserId);
    },
  );

  it.each<MembershipState>(['leave', 'ban'])(
    'should change access from custom to private and not kick bot if bot has membership %s',
    async (membership) => {
      mockReceiveStateEvents(standaloneClient, {
        joinRule: 'knock',
        botMembership: membership,
      });

      render(<AccessSelect roomId={roomId} />, { wrapper: Wrapper });

      expect(
        await screen.findByRole('combobox', { name: 'Access type' }),
      ).toHaveTextContent('Custom');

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
      expect(standaloneClient.kick).not.toHaveBeenCalledWith(roomId, botUserId);
    },
  );

  it('should change access from custom to private and not kick bot if bot has no membership', async () => {
    mockReceiveStateEvents(standaloneClient, { joinRule: 'knock' });

    render(<AccessSelect roomId={roomId} />, { wrapper: Wrapper });

    expect(
      await screen.findByRole('combobox', { name: 'Access type' }),
    ).toHaveTextContent('Custom');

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

  it('should change access from custom to anyone and invite bot if bot has no membership', async () => {
    mockReceiveStateEvents(standaloneClient, { joinRule: 'knock' });

    render(<AccessSelect roomId={roomId} />, { wrapper: Wrapper });

    expect(
      await screen.findByRole('combobox', { name: 'Access type' }),
    ).toHaveTextContent('Custom');

    await userEvent.click(
      screen.getByRole('combobox', { name: 'Access type' }),
    );
    await userEvent.click(screen.getByRole('option', { name: 'Anyone' }));

    expect(standaloneClient.invite).toHaveBeenCalledWith(roomId, botUserId);
    expect(standaloneClient.sendStateEvent).not.toHaveBeenCalled();
  });
});

function mockReceiveStateEvents(
  standaloneClient: MockedStandaloneClient,
  {
    joinRule,
    botMembership,
  }: { joinRule?: JoinRule; botMembership?: MembershipState } = {},
): void {
  standaloneClient.receiveStateEvents.mockImplementation((eventType) => {
    if (eventType === 'm.room.join_rules') {
      return Promise.resolve([
        joinRule
          ? mockRoomJoinRules({ content: { join_rule: joinRule } })
          : mockRoomJoinRules(),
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
              [userId]: 50,
            },
            users_default: 0,
          },
        }),
      ]);
    }

    if (eventType === 'm.room.member' && botMembership) {
      return Promise.resolve([
        mockRoomMember({
          state_key: botUserId,
          content: {
            membership: botMembership,
          },
        }),
      ]);
    }

    return Promise.resolve([]);
  });
}
