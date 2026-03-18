import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import NotFound from '../../pages/NotFound';

function renderNotFound() {
  return render(
    <MemoryRouter>
      <NotFound />
    </MemoryRouter>,
  );
}

describe('NotFound page', () => {
  it('renders without crashing', () => {
    renderNotFound();
    expect(screen.getByText('404')).toBeInTheDocument();
  });

  it('displays the 404 heading', () => {
    renderNotFound();
    expect(screen.getByText('404')).toBeInTheDocument();
  });

  it('displays "Page Not Found" text', () => {
    renderNotFound();
    expect(screen.getByText('Page Not Found')).toBeInTheDocument();
  });

  it('displays a descriptive message', () => {
    renderNotFound();
    expect(screen.getByText(/the page you're looking for doesn't exist/i)).toBeInTheDocument();
  });

  it('renders a "Go Home" link', () => {
    renderNotFound();
    expect(screen.getByText(/go home/i)).toBeInTheDocument();
  });

  it('links to the home page', () => {
    renderNotFound();
    const link = screen.getByRole('link');
    expect(link).toHaveAttribute('href', '/');
  });
});
