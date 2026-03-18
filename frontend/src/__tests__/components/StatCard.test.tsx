import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import StatCard from '../../components/common/StatCard';

describe('StatCard', () => {
  const defaultProps = {
    title: 'Total Materials',
    value: 42,
    icon: <span data-testid="test-icon">IC</span>,
    color: '#3b82f6',
  };

  it('renders without crashing', () => {
    render(<StatCard {...defaultProps} />);
    expect(screen.getByText('Total Materials')).toBeInTheDocument();
  });

  it('displays the title', () => {
    render(<StatCard {...defaultProps} />);
    expect(screen.getByText('Total Materials')).toBeInTheDocument();
  });

  it('displays a numeric value', () => {
    render(<StatCard {...defaultProps} />);
    expect(screen.getByText('42')).toBeInTheDocument();
  });

  it('displays a string value', () => {
    render(<StatCard {...defaultProps} value="$1,200" />);
    expect(screen.getByText('$1,200')).toBeInTheDocument();
  });

  it('renders the icon', () => {
    render(<StatCard {...defaultProps} />);
    expect(screen.getByTestId('test-icon')).toBeInTheDocument();
  });

  it('does not render subtitle when not provided', () => {
    const { container } = render(<StatCard {...defaultProps} />);
    // There should be exactly 2 <p> elements: title and value
    const paragraphs = container.querySelectorAll('p');
    expect(paragraphs.length).toBe(2);
  });

  it('renders subtitle when provided', () => {
    render(<StatCard {...defaultProps} subtitle="Updated today" />);
    expect(screen.getByText('Updated today')).toBeInTheDocument();
  });

  it('applies the background color to the icon container', () => {
    render(<StatCard {...defaultProps} />);
    const iconContainer = screen.getByTestId('test-icon').parentElement;
    expect(iconContainer).toHaveStyle({ backgroundColor: '#3b82f6' });
  });
});
