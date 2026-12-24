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

import { MembershipState } from '@matrix-widget-toolkit/api';
import MeetingRoomOutlined from '@mui/icons-material/MeetingRoomOutlined';
import { Alert, AlertTitle, Button, styled, Typography } from '@mui/material';
import {
  DispatchWithoutAction,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useTranslation } from 'react-i18next';
import { useLoggedIn } from '../../state';
import { makeSelectMembership, useAppSelector } from '../../store';
import { MessageContainer } from './MessageContainer';

const Container = styled(MessageContainer)({
  textAlign: 'center',
});

export function BoardGetAccess({
  roomId,
  roomName,
  membership,
  onKnockRoom,
}: {
  roomId: string;
  roomName?: string;
  membership: MembershipState;
  onKnockRoom: DispatchWithoutAction;
}) {
  const { t } = useTranslation();
  const { standaloneClient, userId } = useLoggedIn();
  const [isLoading, setIsLoading] = useState(membership === 'knock');
  const [error, setError] = useState<'knockFail' | 'joinFail' | undefined>();
  const joinStartedRef = useRef(false);

  const selectInvite = useMemo(
    () => makeSelectMembership(userId, roomId, 'invite'),
    [userId, roomId],
  );

  const memberInvite = useAppSelector(selectInvite);

  const joinRoom = useCallback(async () => {
    if (joinStartedRef.current) return;
    joinStartedRef.current = true;
    try {
      await standaloneClient.joinRoom(roomId);
    } catch (error) {
      console.error('Cannot join the room', error);
      joinStartedRef.current = false;
      setIsLoading(false);
      setError('joinFail');
    }
  }, [standaloneClient, roomId]);

  useEffect(() => {
    if (memberInvite) {
      joinRoom();
    }
  }, [memberInvite, joinRoom]);

  const handleGetAccess = useCallback(async () => {
    setIsLoading(true);
    setError(undefined);

    if (memberInvite) {
      await joinRoom();
      return;
    }

    onKnockRoom();
    try {
      await standaloneClient.knockRoom(roomId);
    } catch (error) {
      console.error('Cannot knock the room', error);
      setIsLoading(false);
      setError('knockFail');
      return;
    }
  }, [memberInvite, joinRoom, roomId, onKnockRoom, standaloneClient]);

  return (
    <Container>
      <MeetingRoomOutlined sx={{ color: 'text.secondary', fontSize: 128 }} />
      <Typography
        variant="h2"
        component="h1"
        color="textSecondary"
        sx={{ mb: 2, mt: 2 }}
      >
        {t('boardGetAccess.title', 'Request access to the board:')}
      </Typography>
      <Typography variant="h2" sx={{ mb: 2 }}>
        {roomName ?? t('dashboard.untitled', 'Untitled')}
      </Typography>
      <Button
        variant="contained"
        sx={{ mb: 2 }}
        onClick={handleGetAccess}
        loading={isLoading}
      >
        {t('boardGetAccess.getAccess', 'Get access')}
      </Button>
      {error && (
        <Alert severity="error">
          <AlertTitle>
            {error === 'knockFail'
              ? t(
                  'boardGetAccess.getAccessFailed',
                  'Cannot access the board: knock failed.',
                  {
                    context: 'knockFail',
                  },
                )
              : t(
                  'boardGetAccess.getAccessFailed',
                  'Cannot access the board: join failed.',
                  {
                    context: 'joinFail',
                  },
                )}
          </AlertTitle>
        </Alert>
      )}
    </Container>
  );
}
