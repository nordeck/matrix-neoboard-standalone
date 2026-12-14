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
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Mock, beforeEach, describe, expect, it, vi } from 'vitest';
import { AccessTypeSelect } from './AccessTypeSelect';

describe('<AccessTypeSelect/>', () => {
  let onChange: Mock;

  beforeEach(() => {
    onChange = vi.fn();
  });

  it('should render private option', () => {
    render(<AccessTypeSelect accessType="private" onChange={onChange} />);

    expect(
      screen.getByRole('combobox', { name: 'Access type' }),
    ).toHaveTextContent('Private');
  });

  it('should render anyone option', () => {
    render(<AccessTypeSelect accessType="anyone" onChange={onChange} />);

    expect(
      screen.getByRole('combobox', { name: 'Access type' }),
    ).toHaveTextContent('Anyone');
  });

  it('should update the rendered option when the access type changes', () => {
    const { rerender } = render(
      <AccessTypeSelect accessType="private" onChange={onChange} />,
    );

    rerender(<AccessTypeSelect accessType="anyone" onChange={onChange} />);

    expect(
      screen.getByRole('combobox', { name: 'Access type' }),
    ).toHaveTextContent('Anyone');
  });

  it('should mark access type as selected', async () => {
    render(<AccessTypeSelect accessType="private" onChange={onChange} />);

    await userEvent.click(
      screen.getByRole('combobox', { name: 'Access type' }),
    );

    expect(
      screen.getByRole('listbox', { name: 'Access type' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Private' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(screen.getByRole('option', { name: 'Anyone' })).toHaveAttribute(
      'aria-selected',
      'false',
    );
  });

  it('should select anyone option', async () => {
    render(<AccessTypeSelect accessType="private" onChange={onChange} />);

    await userEvent.click(
      screen.getByRole('combobox', { name: 'Access type' }),
    );
    await userEvent.click(
      screen.getByRole('option', {
        name: 'Anyone',
        description: 'Anyone with the link can join',
      }),
    );

    expect(onChange).toHaveBeenLastCalledWith('anyone');
  });

  it('should select private option', async () => {
    render(<AccessTypeSelect accessType="anyone" onChange={onChange} />);

    await userEvent.click(
      screen.getByRole('combobox', {
        name: 'Access type',
      }),
    );
    await userEvent.click(
      screen.getByRole('option', {
        name: 'Private',
        description: 'Only invited people can join',
      }),
    );

    expect(onChange).toHaveBeenLastCalledWith('private');
  });
});
