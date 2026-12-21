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
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ComponentType, PropsWithChildren } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MockedWhiteboardManager, mockWhiteboardManager } from '../../lib/test';
import { Application } from '../../state';
import { ApplicationProvider } from '../../state/useApplication';
import { LogoutDialog } from './LogoutDialog';

vi.mock('@matrix-widget-toolkit/mui', async () => ({
  ...(await vi.importActual('@matrix-widget-toolkit/mui')),
  getEnvironment: vi.fn(),
}));

describe('<LogoutDialog/>', () => {
  let application: Application;
  let whiteboardManager: MockedWhiteboardManager;
  let Wrapper: ComponentType<PropsWithChildren>;

  beforeEach(() => {
    vi.mocked(getEnvironment).mockImplementation(
      (_, defaultValue) => defaultValue,
    );

    application = new Application();
    vi.spyOn(application, 'logout').mockResolvedValue();
    vi.spyOn(application, 'start').mockResolvedValue();

    whiteboardManager = mockWhiteboardManager();

    Wrapper = ({ children }: PropsWithChildren) => (
      <ApplicationProvider application={application}>
        <WhiteboardManagerProvider whiteboardManager={whiteboardManager}>
          {children}
        </WhiteboardManagerProvider>
      </ApplicationProvider>
    );
  });

  it('should log out and restart the application', async () => {
    render(<LogoutDialog open onClose={vi.fn()} />, { wrapper: Wrapper });

    await userEvent.click(screen.getByRole('button', { name: 'Log out' }));

    expect(application.logout).toHaveBeenCalledWith(
      whiteboardManager,
      undefined,
    );
    await waitFor(() => {
      expect(application.start).toHaveBeenCalled();
    });
  });

  it('should log out with the logout redirect URL and not restart the application', async () => {
    vi.mocked(getEnvironment).mockImplementation((name, defaultValue) =>
      name === 'REACT_APP_LOGOUT_REDIRECT_URL'
        ? 'https://id.example.com/logout'
        : defaultValue,
    );

    render(<LogoutDialog open onClose={vi.fn()} />, { wrapper: Wrapper });

    await userEvent.click(screen.getByRole('button', { name: 'Log out' }));

    expect(application.logout).toHaveBeenCalledWith(
      whiteboardManager,
      'https://id.example.com/logout',
    );
    expect(application.start).not.toHaveBeenCalled();
  });

  it('should disable the dialog while logging out', async () => {
    vi.mocked(application.logout).mockReturnValue(new Promise(() => {}));

    render(<LogoutDialog open onClose={vi.fn()} />, { wrapper: Wrapper });

    await userEvent.click(screen.getByRole('button', { name: 'Log out' }));

    expect(screen.getByRole('button', { name: /Log out/ })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();
    expect(application.start).not.toHaveBeenCalled();
  });
});
