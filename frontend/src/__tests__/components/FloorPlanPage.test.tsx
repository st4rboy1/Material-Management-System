import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { SnackbarProvider } from 'notistack';

vi.mock('../../services/api', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn().mockResolvedValue({ data: {} }),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}));

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({
    hasRole: (...roles: string[]) => roles.includes('manager'),
  }),
}));

vi.mock('../../pages/floorPlan/components/FloorPlanCanvasEditor', () => ({
  default: () => <div data-testid="mock-floor-canvas">Mock Floor Canvas</div>,
}));

import api from '../../services/api';
import FloorPlanPage from '../../pages/floorPlan/FloorPlanPage';

const floorPlanSummary = {
  id: 10,
  company_id: 1,
  company_name: 'Acme Corp',
  name: 'Main Floor',
  floor: 1,
  width: 1200,
  height: 800,
  bg_image_url: null,
  is_active: true,
  zone_count: 1,
};

const floorPlanDetails = {
  ...floorPlanSummary,
  company_code: 'ACME',
  zones: [
    {
      id: 100,
      floor_plan_id: 10,
      department_id: 2,
      department_name: 'IT',
      department_code: 'IT',
      label: 'IT Zone',
      x: 20,
      y: 20,
      width: 320,
      height: 220,
      color: '#3b82f6',
      seat_count: 1,
      occupied_count: 1,
      seats: [
        {
          id: 501,
          zone_id: 100,
          employee_id: 7,
          employee_name: 'John Doe',
          employee_code: 'EMP-007',
          label: 'A-01',
          x: 40,
          y: 70,
          status: 'occupied',
          has_low_stock: false,
        },
      ],
    },
  ],
};

function setupApiMocks() {
  (api.get as ReturnType<typeof vi.fn>).mockImplementation((url: string) => {
    if (url === '/companies') {
      return Promise.resolve({
        data: {
          data: [{ id: 1, name: 'Acme Corp', code: 'ACME' }],
        },
      });
    }

    if (url === '/floor-plans') {
      return Promise.resolve({
        data: {
          data: [floorPlanSummary],
        },
      });
    }

    if (url === '/departments') {
      return Promise.resolve({
        data: {
          data: [{ id: 2, name: 'IT', code: 'IT', company_id: 1 }],
        },
      });
    }

    if (url === '/employees') {
      return Promise.resolve({
        data: {
          data: [
            {
              id: 7,
              first_name: 'John',
              last_name: 'Doe',
              employee_code: 'EMP-007',
              department_id: 2,
            },
          ],
        },
      });
    }

    if (url === '/floor-plans/10') {
      return Promise.resolve({ data: floorPlanDetails });
    }

    if (url === '/floor-seats/501/materials') {
      return Promise.resolve({
        data: {
          seat: floorPlanDetails.zones[0].seats[0],
          employee: {
            id: 7,
            employee_code: 'EMP-007',
            first_name: 'John',
            last_name: 'Doe',
            department_id: 2,
          },
          issued_material_count: 0,
          net_held_quantity: 0,
          has_low_stock: false,
          issued_materials: [],
        },
      });
    }

    return Promise.resolve({ data: { data: [] } });
  });
}

async function renderPage() {
  await act(async () => {
    render(
      <MemoryRouter>
        <SnackbarProvider>
          <FloorPlanPage />
        </SnackbarProvider>
      </MemoryRouter>,
    );
  });
}

async function selectCompany(companyId = '1') {
  const companySelect = (await screen.findByLabelText('Company')) as HTMLSelectElement;
  await act(async () => {
    fireEvent.change(companySelect, { target: { value: companyId } });
  });
}

describe('FloorPlanPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setupApiMocks();
    localStorage.setItem('mms_user', JSON.stringify({ company_id: 1 }));
  });

  it('renders floor plan page and canvas', async () => {
    await renderPage();

    expect(await screen.findByText('Interactive Floor Plan')).toBeInTheDocument();
    expect(await screen.findByText('Select company first')).toBeInTheDocument();
    await selectCompany('1');
    expect(await screen.findByText('Edit Layout')).toBeInTheDocument();
    expect(await screen.findByTestId('mock-floor-canvas')).toBeInTheDocument();
  });

  it('enters edit mode and shows phase 3 controls', async () => {
    await renderPage();
    await selectCompany('1');

    const editButton = await screen.findByText('Edit Layout');
    await act(async () => {
      fireEvent.click(editButton);
    });

    expect(await screen.findByText('Add Zone')).toBeInTheDocument();
    expect(await screen.findByText('Add Seat')).toBeInTheDocument();
    expect(await screen.findByText('Save Layout')).toBeInTheDocument();
    expect(await screen.findByLabelText('Canvas Width')).toBeInTheDocument();
    expect(await screen.findByLabelText('Canvas Height')).toBeInTheDocument();
  });
});
