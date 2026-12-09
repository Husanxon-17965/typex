import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { Segmented } from './Segmented';

function Harness() {
  const [v, setV] = useState('average');
  return (
    <Segmented
      label="Difficulty"
      value={v}
      onChange={setV}
      options={[
        { value: 'easy', label: 'Easy' },
        { value: 'average', label: 'Average' },
        { value: 'hard', label: 'Hard' },
      ]}
    />
  );
}

describe('Segmented', () => {
  it('marks the selected option and changes on click', () => {
    render(<Harness />);
    expect(screen.getByRole('radio', { name: 'Average' })).toHaveAttribute('aria-checked', 'true');
    fireEvent.click(screen.getByRole('radio', { name: 'Hard' }));
    expect(screen.getByRole('radio', { name: 'Hard' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('radio', { name: 'Average' })).toHaveAttribute('aria-checked', 'false');
  });

  it('moves with arrow keys and wraps around', () => {
    render(<Harness />);
    const avg = screen.getByRole('radio', { name: 'Average' });
    fireEvent.keyDown(avg, { key: 'ArrowRight' });
    expect(screen.getByRole('radio', { name: 'Hard' })).toHaveAttribute('aria-checked', 'true');
    fireEvent.keyDown(screen.getByRole('radio', { name: 'Hard' }), { key: 'ArrowRight' });
    expect(screen.getByRole('radio', { name: 'Easy' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('radio', { name: 'Easy' })).toHaveFocus();
  });

  it('only the selected option is in the tab order', () => {
    render(<Harness />);
    expect(screen.getByRole('radio', { name: 'Average' })).toHaveAttribute('tabindex', '0');
    expect(screen.getByRole('radio', { name: 'Easy' })).toHaveAttribute('tabindex', '-1');
  });
});
