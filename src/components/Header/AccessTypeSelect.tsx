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

import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import MeetingRoomOutlinedIcon from '@mui/icons-material/MeetingRoomOutlined';
import {
  FormControl,
  InputLabel,
  ListItemIcon,
  ListItemText,
  MenuItem,
  Select,
  SelectChangeEvent,
} from '@mui/material';
import { visuallyHidden } from '@mui/utils';
import { TFunction } from 'i18next';
import { Dispatch, ReactElement, useCallback, useId } from 'react';
import { useTranslation } from 'react-i18next';

export type AccessType = 'private' | 'anyone';

export function AccessTypeSelect({
  accessType,
  onChange,
}: {
  accessType: AccessType;
  onChange: Dispatch<AccessType>;
}) {
  const { t } = useTranslation();

  const handleOnChange = useCallback(
    (event: SelectChangeEvent) => {
      const value = event.target.value as AccessType;
      onChange(value);
    },
    [onChange],
  );

  const selectInputLabelId = useId();
  const selectId = useId();

  return (
    <FormControl>
      <InputLabel id={selectInputLabelId} sx={visuallyHidden}>
        {t('accessTypeSelect.label', 'Access type')}
      </InputLabel>

      <Select
        id={selectId}
        labelId={selectInputLabelId}
        sx={{
          '& .MuiSelect-select': {
            display: 'flex',
            alignItems: 'center',
            minWidth: 50,
            paddingY: 0.5,
          },

          '& .MuiListItemIcon-root': {
            minWidth: 25,
          },
        }}
        value={accessType}
        onChange={handleOnChange}
        renderValue={(value) => (
          <>
            <ListItemIcon>{itemIcon(value)}</ListItemIcon>
            <ListItemText primary={itemText(value, t)} />
          </>
        )}
      >
        {renderMenuItem('private', selectId, t)}
        {renderMenuItem('anyone', selectId, t)}
      </Select>
    </FormControl>
  );
}

const renderMenuItem = (
  accessType: AccessType,
  selectId: string,
  t: TFunction,
) => {
  const itemLabelId = `${selectId}-${accessType}-label`;
  const itemDescriptionId = `${selectId}-${accessType}-description`;

  return (
    <MenuItem
      key={accessType}
      value={accessType}
      aria-labelledby={itemLabelId}
      aria-describedby={itemDescriptionId}
    >
      <ListItemIcon>{itemIcon(accessType)}</ListItemIcon>
      <ListItemText
        primary={itemText(accessType, t)}
        secondary={itemDescription(accessType, t)}
        slotProps={{
          primary: { id: itemLabelId },
          secondary: { id: itemDescriptionId, noWrap: true },
        }}
      />
    </MenuItem>
  );
};

function itemIcon(accessType: AccessType): ReactElement {
  switch (accessType) {
    case 'private':
      return <LockOutlinedIcon fontSize="small" />;
    case 'anyone':
      return <MeetingRoomOutlinedIcon fontSize="small" />;
  }
}

function itemText(accessType: AccessType, t: TFunction): string {
  switch (accessType) {
    case 'private':
      return t('accessTypeSelect.private.text', 'Private');
    case 'anyone':
      return t('accessTypeSelect.anyone.text', 'Anyone');
  }
}

function itemDescription(accessType: AccessType, t: TFunction): string {
  switch (accessType) {
    case 'private':
      return t(
        'accessTypeSelect.private.description',
        'Only invited people can join',
      );
    case 'anyone':
      return t(
        'accessTypeSelect.anyone.description',
        'Anyone with the link can join',
      );
  }
}
