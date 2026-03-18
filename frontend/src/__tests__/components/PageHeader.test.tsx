import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import PageHeader from '../../components/common/PageHeader';

describe('PageHeader', () => {
  it('renders without crashing', () => {
    render(<PageHeader title="Materials" />);
    expect(screen.getByText('Materials')).toBeInTheDocument();
  });

  it('displays the title as an h1 element', () => {
    render(<PageHeader title="Dashboard" />);
    const heading = screen.getByRole('heading', { level: 1 });
    expect(heading).toHaveTextContent('Dashboard');
  });

  it('does not render subtitle when not provided', () => {
    const { container } = render(<PageHeader title="Test" />);
    const paragraphs = container.querySelectorAll('p');
    expect(paragraphs.length).toBe(0);
  });

  it('renders subtitle when provided', () => {
    render(<PageHeader title="Materials" subtitle="Manage your inventory" />);
    expect(screen.getByText('Manage your inventory')).toBeInTheDocument();
  });

  it('does not render action slot when not provided', () => {
    render(<PageHeader title="Test" />);
    // The action wrapper should not exist
    expect(screen.queryByTestId('action')).not.toBeInTheDocument();
  });

  it('renders action slot when provided', () => {
    render(<PageHeader title="Materials" action={<button data-testid="add-btn">Add</button>} />);
    expect(screen.getByTestId('add-btn')).toBeInTheDocument();
    expect(screen.getByText('Add')).toBeInTheDocument();
  });

  it('renders a separator', () => {
    const { container } = render(<PageHeader title="Test" />);
    // Separator renders as a div with role="none" or a <hr>-like element
    const separator =
      container.querySelector('[data-slot="separator"]') ||
      container.querySelector('[role="none"]') ||
      container.querySelector('hr');
    expect(separator).toBeTruthy();
  });
});
