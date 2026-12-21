/*
 * Copyright 2024-2026 Nordeck IT + Consulting GmbH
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

import { useWhiteboardManager } from '@nordeck/matrix-neoboard-react-sdk';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getEnvironmentUrl } from '../../lib';
import { useApplication } from '../../state/useApplication';
import { ConfirmDialog } from '../ConfirmDialog';

type ExportDialogProps = {
  open: boolean;
  onClose: () => void;
};

export function LogoutDialog({ open, onClose }: ExportDialogProps) {
  const application = useApplication();
  const whiteboardManager = useWhiteboardManager();
  const { t } = useTranslation();
  const logoutRedirectUrl = getEnvironmentUrl('REACT_APP_LOGOUT_REDIRECT_URL');
  const [loggingOut, setLoggingOut] = useState(false);

  const handleConfirm = useCallback(async () => {
    setLoggingOut(true);
    await application.logout(whiteboardManager, logoutRedirectUrl);
    if (!logoutRedirectUrl) {
      application.start();
    }
  }, [application, whiteboardManager, logoutRedirectUrl]);

  return (
    <ConfirmDialog
      confirmActionLabel={t('logOutDialog.logOut', 'Log out')}
      loading={loggingOut}
      onClose={onClose}
      onConfirm={handleConfirm}
      open={open}
      title={t('logOutDialog.title', 'Are you sure you want to log out?')}
    />
  );
}
