import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { SnackbarProvider } from 'notistack';

// Mock AuthContext
const mockRegister = vi.fn();
vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({
    register: mockRegister,
    user: null,
    loading: false,
    login: vi.fn(),
    logout: vi.fn(),
    hasRole: vi.fn().mockReturnValue(false),
  }),
}));

// Mock react-router-dom navigate
const mockNavigate = vi.fn();
vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-router-dom')>();
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

import Register from '../../pages/Register';

function renderRegister() {
  return render(
    <MemoryRouter>
      <SnackbarProvider>
        <Register />
      </SnackbarProvider>
    </MemoryRouter>,
  );
}

describe('Register page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders without crashing', () => {
    renderRegister();
    expect(screen.getByText('Create Account')).toBeInTheDocument();
  });

  it('displays the page heading', () => {
    renderRegister();
    expect(screen.getByText('Create Account')).toBeInTheDocument();
    expect(screen.getByText('Join the Material Management System')).toBeInTheDocument();
  });

  it('renders all form fields', () => {
    renderRegister();
    expect(screen.getByText('First Name')).toBeInTheDocument();
    expect(screen.getByText('Last Name')).toBeInTheDocument();
    expect(screen.getByText('Email')).toBeInTheDocument();
    expect(screen.getByText('Password')).toBeInTheDocument();
    expect(screen.getByText('Confirm Password')).toBeInTheDocument();
  });

  it('renders a Register button', () => {
    renderRegister();
    expect(screen.getByRole('button', { name: /register/i })).toBeInTheDocument();
  });

  it('renders a link to the login page', () => {
    renderRegister();
    const signInLink = screen.getByText('Sign in');
    expect(signInLink).toBeInTheDocument();
    expect(signInLink.closest('a')).toHaveAttribute('href', '/login');
  });

  it('calls register with form data on submit', async () => {
    mockRegister.mockResolvedValueOnce({ id: '1', email: 'test@test.com' });
    renderRegister();

    const inputs = document.querySelectorAll('input');
    // inputs order: first_name, last_name, email, password, confirmPassword
    fireEvent.change(inputs[0], { target: { value: 'John' } });
    fireEvent.change(inputs[1], { target: { value: 'Doe' } });
    fireEvent.change(inputs[2], { target: { value: 'john@test.com' } });
    fireEvent.change(inputs[3], { target: { value: 'Password1!' } });
    fireEvent.change(inputs[4], { target: { value: 'Password1!' } });

    fireEvent.submit(document.querySelector('form')!);

    await waitFor(() => {
      expect(mockRegister).toHaveBeenCalledWith({
        first_name: 'John',
        last_name: 'Doe',
        email: 'john@test.com',
        password: 'Password1!',
      });
    });
  });

  it('navigates to / on successful registration', async () => {
    mockRegister.mockResolvedValueOnce({ id: '1' });
    renderRegister();

    const inputs = document.querySelectorAll('input');
    fireEvent.change(inputs[0], { target: { value: 'John' } });
    fireEvent.change(inputs[1], { target: { value: 'Doe' } });
    fireEvent.change(inputs[2], { target: { value: 'john@test.com' } });
    fireEvent.change(inputs[3], { target: { value: 'Password1!' } });
    fireEvent.change(inputs[4], { target: { value: 'Password1!' } });

    fireEvent.submit(document.querySelector('form')!);

    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledWith('/');
    });
  });

  it('shows error on failed registration', async () => {
    mockRegister.mockRejectedValueOnce({
      response: { data: { error: 'Email already in use' } },
    });
    renderRegister();

    const inputs = document.querySelectorAll('input');
    fireEvent.change(inputs[0], { target: { value: 'John' } });
    fireEvent.change(inputs[1], { target: { value: 'Doe' } });
    fireEvent.change(inputs[2], { target: { value: 'john@test.com' } });
    fireEvent.change(inputs[3], { target: { value: 'Password1!' } });
    fireEvent.change(inputs[4], { target: { value: 'Password1!' } });

    fireEvent.submit(document.querySelector('form')!);

    await waitFor(() => {
      expect(screen.getByText('Email already in use')).toBeInTheDocument();
    });
  });

  it('does not call register when passwords do not match', async () => {
    renderRegister();

    const inputs = document.querySelectorAll('input');
    fireEvent.change(inputs[0], { target: { value: 'John' } });
    fireEvent.change(inputs[1], { target: { value: 'Doe' } });
    fireEvent.change(inputs[2], { target: { value: 'john@test.com' } });
    fireEvent.change(inputs[3], { target: { value: 'Password1!' } });
    fireEvent.change(inputs[4], { target: { value: 'Different1!' } });

    fireEvent.submit(document.querySelector('form')!);

    await waitFor(() => {
      expect(screen.getByText('Passwords do not match')).toBeInTheDocument();
    });
    expect(mockRegister).not.toHaveBeenCalled();
  });
});
