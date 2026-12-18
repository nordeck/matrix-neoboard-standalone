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

import { getEnvironment } from '@matrix-widget-toolkit/mui';
import { WhiteboardManagerProvider } from '@nordeck/matrix-neoboard-react-sdk';
import {
  mockPowerLevelsEvent,
  mockRoomVersion12CreateEvent,
} from '@nordeck/matrix-neoboard-react-sdk/src/lib/testUtils/matrixTestUtils';
import { render, screen } from '@testing-library/react';
import { ComponentType, PropsWithChildren, useState } from 'react';
import { Provider } from 'react-redux';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { mockWhiteboardManager } from '../../lib/test';
import { mockLoggedInApis } from '../../lib/testUtils';
import { mockRoomJoinRules } from '../../lib/testUtils/matrixTestUtils';
import { Application, LoggedInProvider } from '../../state';
import { ApplicationProvider } from '../../state/useApplication';
import { createStore, initializeStore } from '../../store';
import {
  MockedStandaloneClient,
  mockStandaloneClient,
} from '../../toolkit/standalone/client/mockStandaloneClient';
import { HeaderMenu } from './HeaderMenu.tsx';

vi.mock('@matrix-widget-toolkit/mui', async () => ({
  ...(await vi.importActual('@matrix-widget-toolkit/mui')),
  getEnvironment: vi.fn(),
}));

const roomId = '!room-id:example.com';
const userId = '@alice:example.com';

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

describe('<HeaderMenu/>', () => {
  let standaloneClient: MockedStandaloneClient;
  let application: Application;
  let Wrapper: ComponentType<PropsWithChildren>;

  beforeEach(() => {
    standaloneClient = mockStandaloneClient();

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

    application = new Application();
    const whiteboardManager = mockWhiteboardManager();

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
          <ApplicationProvider application={application}>
            <WhiteboardManagerProvider whiteboardManager={whiteboardManager}>
              <LoggedInProvider loggedInState={loggedInState}>
                {children}
              </LoggedInProvider>
            </WhiteboardManagerProvider>
          </ApplicationProvider>
        </Provider>
      );
    };
  });

  it('should render without exploding', async () => {
    render(<HeaderMenu roomId={roomId} />, { wrapper: Wrapper });

    expect(
      await screen.findByRole('combobox', { name: 'Access type' }),
    ).toHaveTextContent('Private');
  });
});
