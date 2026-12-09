import { render, screen } from '@testing-library/react-native';

import EventsScreen from '../screens/EventsScreen';

describe('EventsScreen', () => {
  it('renders', async () => {
    await render(<EventsScreen />);
    expect(screen.getByText('Events')).toBeOnTheScreen();
  });
});
