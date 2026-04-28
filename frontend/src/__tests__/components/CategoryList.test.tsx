import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { SnackbarProvider } from 'notistack';

// Mock api module
vi.mock('../../services/api', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}));

// Mock AuthContext
vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({
    user: { id: '1', role: 'admin' },
    hasRole: vi.fn().mockReturnValue(true),
    login: vi.fn(),
    logout: vi.fn(),
    loading: false,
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

// Mock usePasswordConfirm
vi.mock('../../hooks/usePasswordConfirm', () => ({
  usePasswordConfirm: () => ({
    confirm: vi.fn().mockResolvedValue(true),
    PasswordConfirmGate: () => null,
  }),
}));

import api from '../../services/api';
import CategoryList from '../../pages/categories/CategoryList';

const mockCategories = [
  {
    id: 1,
    name: 'Electronics',
    description: 'Electronic components',
    material_count: 15,
    is_active: true,
  },
  {
    id: 2,
    name: 'Plumbing',
    description: 'Pipes and fittings',
    material_count: 8,
    is_active: true,
  },
  {
    id: 3,
    name: 'Safety',
    description: 'Safety equipment',
    material_count: 0,
    is_active: false,
  },
];

async function renderCategoryList() {
  let result!: ReturnType<typeof render>;
  await act(async () => {
    result = render(
      <MemoryRouter>
        <SnackbarProvider>
          <CategoryList />
        </SnackbarProvider>
      </MemoryRouter>,
    );
  });
  return result;
}

describe('CategoryList', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    (api.get as ReturnType<typeof vi.fn>).mockResolvedValue({ data: mockCategories });
  });

  it('renders page header', async () => {
    await renderCategoryList();
    expect(screen.getByText('Categories')).toBeInTheDocument();
  });

  it('renders Add Category button', async () => {
    await renderCategoryList();
    expect(screen.getByRole('button', { name: /add category/i })).toBeInTheDocument();
  });

  it('displays categories after loading', async () => {
    await renderCategoryList();
    await waitFor(() => {
      expect(screen.getByText(/Electronics/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/Plumbing/i)).toBeInTheDocument();
    // Safety is inactive, so it won't be shown by default
  });

  it('shows "No categories found" when data is empty', async () => {
    (api.get as ReturnType<typeof vi.fn>).mockResolvedValue({ data: [] });
    await renderCategoryList();
    await waitFor(() => {
      expect(screen.getByText('No categories found')).toBeInTheDocument();
    });
  });

  it('calls api.get with categories endpoint', async () => {
    await renderCategoryList();
    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith('/categories', expect.any(Object));
    });
  });

  it('renders search input', async () => {
    await renderCategoryList();
    expect(screen.getByPlaceholderText('Search categories...')).toBeInTheDocument();
  });

  it('filters categories by search text', async () => {
    await renderCategoryList();
    await waitFor(() => {
      expect(screen.getByText('Electronics')).toBeInTheDocument();
    });

    const searchInput = screen.getByPlaceholderText('Search categories...');
    fireEvent.change(searchInput, { target: { value: 'Plumbing' } });

    expect(screen.queryByText('Electronics')).not.toBeInTheDocument();
    expect(screen.getByText('Plumbing')).toBeInTheDocument();
  });

  it('shows Show Archived button', async () => {
    await renderCategoryList();
    expect(screen.getByRole('button', { name: /show archived/i })).toBeInTheDocument();
  });

  it('displays active/inactive badges', async () => {
    await renderCategoryList();
    await waitFor(() => {
      const activeBadges = screen.getAllByText('Active');
      expect(activeBadges.length).toBe(2);
    });

    // Click Show Archived to see inactive categories
    fireEvent.click(screen.getByRole('button', { name: /show archived/i }));

    await waitFor(() => {
      const inactiveBadges = screen.getAllByText('Inactive');
      expect(inactiveBadges.length).toBeGreaterThanOrEqual(1);
    });
  });

  it('opens create dialog when Add Category is clicked', async () => {
    await renderCategoryList();
    fireEvent.click(screen.getByRole('button', { name: /add category/i }));
    await waitFor(() => {
      expect(screen.getByText('New Category')).toBeInTheDocument();
    });
  });

  it('displays category descriptions', async () => {
    await renderCategoryList();
    await waitFor(() => {
      expect(screen.getByText('Electronic components')).toBeInTheDocument();
    });
    expect(screen.getByText('Pipes and fittings')).toBeInTheDocument();
  });

  it('shows a generated category marker beside the name', async () => {
    await renderCategoryList();
    await waitFor(() => {
      expect(screen.getByText('Electronics')).toBeInTheDocument();
    });

    expect(screen.getByLabelText('Electronics category marker')).toBeInTheDocument();
  });
});
