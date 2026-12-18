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
  WhiteboardInstance,
  WhiteboardManagerProvider,
} from '@nordeck/matrix-neoboard-react-sdk';
import { render, screen, waitFor } from '@testing-library/react';
import { ComponentType, PropsWithChildren, useState } from 'react';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MockedWhiteboardManager, mockWhiteboardManager } from '../../lib/test';
import { mockLoggedInApis } from '../../lib/testUtils';
import { createStore } from '../../store';
import { StandaloneWidgetApi } from '../../toolkit/standalone';
import { mockStandaloneClient } from '../../toolkit/standalone/client/mockStandaloneClient';
import { RoomIdMockProvider } from '../RoomIdProvider';
import { useStandaloneWidgetApi } from '../StandaloneWidgetApiProvider';
import { BoardView } from './BoardView';

// Replace the board itself, it is not under test here
vi.mock('@nordeck/matrix-neoboard-react-sdk', async () => ({
  ...(await vi.importActual('@nordeck/matrix-neoboard-react-sdk')),
  App: () => <div>NeoBoard</div>,
  ConnectionStateDialog: () => null,
  // Depends on document.fonts, which happy-dom doesn't provide
  FontsLoadedContextProvider: ({ children }: PropsWithChildren) => children,
}));

vi.mock('../SnapshotLoadStateDialog/SnapshotLoadStateDialog', () => ({
  SnapshotLoadStateDialog: () => null,
}));

vi.mock('../StandaloneWidgetApiProvider', () => ({
  useStandaloneWidgetApi: vi.fn(),
}));

const roomId = '!room-id:example.com';
const userId = '@alice:example.com';

describe('<BoardView/>', () => {
  let whiteboard: WhiteboardInstance;
  let whiteboardManager: MockedWhiteboardManager;
  let Wrapper: ComponentType<PropsWithChildren>;

  beforeEach(() => {
    const standaloneClient = mockStandaloneClient();
    standaloneClient.receiveStateEvents.mockResolvedValue([]);
    const { standaloneApi, widgetApi } = mockLoggedInApis({
      userId,
      roomId,
      standaloneClient,
    });
    // mockLoggedInApis creates a StandaloneWidgetApiImpl
    vi.mocked(useStandaloneWidgetApi).mockReturnValue(
      widgetApi as StandaloneWidgetApi,
    );

    whiteboard = {
      persist: vi.fn().mockResolvedValue(undefined),
      destroy: vi.fn(),
    } as unknown as WhiteboardInstance;
    whiteboardManager = mockWhiteboardManager(whiteboard);

    Wrapper = ({ children }: PropsWithChildren) => {
      const [store] = useState(() => createStore({ standaloneApi, widgetApi }));

      return (
        <Provider store={store}>
          <MemoryRouter>
            <RoomIdMockProvider value={{ roomId }}>
              <WhiteboardManagerProvider whiteboardManager={whiteboardManager}>
                {children}
              </WhiteboardManagerProvider>
            </RoomIdMockProvider>
          </MemoryRouter>
        </Provider>
      );
    };
  });

  it('should save and destroy the whiteboard when it unmounts', async () => {
    const { unmount } = render(<BoardView />, { wrapper: Wrapper });
    expect(await screen.findByText('NeoBoard')).toBeInTheDocument();

    unmount();

    await waitFor(() => {
      expect(whiteboardManager.clear).toHaveBeenCalledTimes(1);
    });
    expect(whiteboard.persist).toHaveBeenCalledTimes(1);
    expect(whiteboardManager.activeWhiteboardSubject.getValue()).toBe(
      undefined,
    );
  });

  it('should destroy the whiteboard when it unmounts even if saving fails', async () => {
    const consoleErrorSpy = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {});
    const error = new Error('test_error');
    vi.mocked(whiteboard.persist).mockRejectedValue(error);

    const { unmount } = render(<BoardView />, { wrapper: Wrapper });
    expect(await screen.findByText('NeoBoard')).toBeInTheDocument();

    unmount();

    await waitFor(() => {
      expect(whiteboardManager.clear).toHaveBeenCalledTimes(1);
    });
    expect(whiteboard.destroy).toHaveBeenCalledTimes(1);
    expect(consoleErrorSpy).toHaveBeenCalledWith(
      'Error persisting whiteboard:',
      error,
    );

    consoleErrorSpy.mockRestore();
  });
});
