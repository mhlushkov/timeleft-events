import { render, screen, userEvent } from '@testing-library/react-native';
import type { ComponentType } from 'react';

import type { SortMenuProps } from '../sortOptions';

// Jest runs as iOS, where `./SortMenu` resolves to the native menu. Load the Android / web popover by path.
const { SortMenu } = jest.requireActual<{ SortMenu: ComponentType<SortMenuProps> }>('../SortMenu.tsx');

describe('SortMenu (Android / web popover)', () => {
  it('opens on tap, marks the current sort and applies a new one straight away', async () => {
    const onChange = jest.fn();
    await render(<SortMenu sort="date" onChange={onChange} />);

    await userEvent.press(screen.getByRole('button', { name: 'Sort: Soonest. Change sort' }));
    expect(screen.getByRole('radio', { name: 'Sort by Soonest' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Sort by Most spots' })).not.toBeChecked();

    await userEvent.press(screen.getByRole('radio', { name: 'Sort by Most spots' }));
    expect(onChange).toHaveBeenCalledWith('spotsLeft');
    expect(screen.queryByRole('menu')).not.toBeOnTheScreen();
  });

  it('closes without a change when the current sort is picked again', async () => {
    const onChange = jest.fn();
    await render(<SortMenu sort="popularity" onChange={onChange} />);

    await userEvent.press(screen.getByRole('button', { name: 'Sort: Most popular. Change sort' }));
    await userEvent.press(screen.getByRole('radio', { name: 'Sort by Most popular' }));

    expect(onChange).not.toHaveBeenCalled();
    expect(screen.queryByRole('menu')).not.toBeOnTheScreen();
  });
});
