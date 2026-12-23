import { fireEvent, screen } from '@testing-library/react-native';

export async function pressButton(label: string): Promise<void> {
  const button = await screen.findByRole('button', { name: label });
  await fireEvent.press(button);
}

export async function pressTab(label: string): Promise<void> {
  const tab = await screen.findByRole('tab', { name: label });
  await fireEvent.press(tab);
}

export async function enterSearchQuery(query: string): Promise<void> {
  const searchInput = await screen.findByLabelText('Search query');
  await fireEvent.changeText(searchInput, query);
}
