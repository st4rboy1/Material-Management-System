import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSnackbar } from 'notistack';
import {
  AlertTriangle,
  Grip,
  MapPinned,
  Package2,
  PencilLine,
  Plus,
  Save,
  Trash2,
  UserRound,
  XCircle,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import api from '@/services/api';
import { useAuth } from '@/context/AuthContext';
import TransactionForm from '@/pages/transactions/TransactionForm';
import type { TransactionFormInitialValues } from '@/pages/transactions/hooks/useTransactionForm';
import FloorPlanCanvasEditor, {
  type CanvasSeat,
  type CanvasZone,
} from '@/pages/floorPlan/components/FloorPlanCanvasEditor';
import { formatQuantity } from '@/lib/utils';

interface CompanyOption {
  id: number;
  name: string;
  code: string;
}

interface DepartmentOption {
  id: number;
  name: string;
  code: string;
  company_id: number | null;
}

interface EmployeeOption {
  id: number;
  first_name: string;
  last_name: string;
  employee_code: string;
  department_id: number;
}

interface FloorPlanZone extends CanvasZone {
  seat_count: number;
  occupied_count: number;
}

interface FloorPlanSummary {
  id: number;
  company_id: number;
  company_name: string | null;
  name: string;
  floor: number;
  width: number;
  height: number;
  bg_image_url: string | null;
  is_active: boolean;
  zone_count: number;
}

interface FloorPlanDetails extends FloorPlanSummary {
  company_code: string | null;
  zones: FloorPlanZone[];
}

interface SeatMaterialItem {
  material_id: number;
  material_name: string | null;
  material_sku: string | null;
  unit: string | null;
  issued_quantity: number;
  returned_quantity: number;
  net_quantity: number;
  low_stock: boolean;
}

interface SeatMaterialsResponse {
  seat: CanvasSeat;
  employee: {
    id: number;
    employee_code: string;
    first_name: string;
    last_name: string;
    department_id: number;
  } | null;
  issued_material_count: number;
  net_held_quantity: number;
  has_low_stock: boolean;
  issued_materials: SeatMaterialItem[];
}

const readList = <T,>(payload: unknown): T[] => {
  const maybeObject = payload as { data?: unknown };
  if (Array.isArray(maybeObject?.data)) return maybeObject.data as T[];
  if (Array.isArray(payload)) return payload as T[];
  return [];
};

const cloneZones = (zones: CanvasZone[]) =>
  zones.map((zone) => ({
    ...zone,
    seats: zone.seats.map((seat) => ({ ...seat })),
  }));

const toInt = (value: string, fallback: number) => {
  const n = Number.parseInt(value, 10);
  return Number.isNaN(n) ? fallback : n;
};

const labelForSeat = (seat: CanvasSeat) => seat.employee_code || seat.label;

const SEAT_WIDTH = 56;
const SEAT_HEIGHT = 36;
const SEAT_SPACING_X = 64;
const SEAT_SPACING_Y = 42;
const DIRECT_IMAGE_URL_REGEX = /\.(png|jpe?g|gif|webp|svg)(\?.*)?$/i;
const LOCAL_FILE_PATH_REGEX = /^[a-zA-Z]:[\\/]/;

const isLocalFilePathInput = (value: string) =>
  value.startsWith('file://') || LOCAL_FILE_PATH_REGEX.test(value);

const isLikelyDirectImageUrl = (raw: string | null | undefined) => {
  if (!raw) return true;
  const value = raw.trim();
  if (!value) return true;
  if (isLocalFilePathInput(value)) return false;
  if (value.startsWith('data:image/')) return true;
  if (value.startsWith('blob:')) return true;

  try {
    const parsed = new URL(value);
    return DIRECT_IMAGE_URL_REGEX.test(parsed.pathname);
  } catch {
    return false;
  }
};

const getSeatBounds = (zone: CanvasZone) => {
  const minX = zone.x + 6;
  const maxX = zone.x + Math.max(zone.width - SEAT_WIDTH - 6, 6);
  const minY = zone.y + 36;
  const maxY = zone.y + Math.max(zone.height - SEAT_HEIGHT - 6, 36);
  return { minX, maxX, minY, maxY };
};

const getSeatPositionInZone = (zone: CanvasZone, seatIndex: number) => {
  const { minX, maxX, minY, maxY } = getSeatBounds(zone);
  const seatsPerRow = Math.max(Math.floor((maxX - minX) / SEAT_SPACING_X) + 1, 1);
  const col = seatIndex % seatsPerRow;
  const row = Math.floor(seatIndex / seatsPerRow);

  return {
    x: Math.min(minX + col * SEAT_SPACING_X, maxX),
    y: Math.min(minY + row * SEAT_SPACING_Y, maxY),
  };
};

export default function FloorPlanPage() {
  const navigate = useNavigate();
  const { enqueueSnackbar } = useSnackbar();
  const { hasRole } = useAuth();

  const canTransact = hasRole('admin', 'manager');
  const canEditLayout = hasRole('admin', 'manager');
  const canDeletePlan = hasRole('admin');

  const [companies, setCompanies] = useState<CompanyOption[]>([]);
  const [selectedCompanyId, setSelectedCompanyId] = useState<string>('');

  const [plans, setPlans] = useState<FloorPlanSummary[]>([]);
  const [selectedPlanId, setSelectedPlanId] = useState<string>('');
  const [showArchivedPlans, setShowArchivedPlans] = useState(false);

  const [departments, setDepartments] = useState<DepartmentOption[]>([]);
  const [employees, setEmployees] = useState<EmployeeOption[]>([]);

  const [planDetails, setPlanDetails] = useState<FloorPlanDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [planLoading, setPlanLoading] = useState(false);

  const [selectedZoneId, setSelectedZoneId] = useState<number | null>(null);
  const [selectedSeatId, setSelectedSeatId] = useState<number | null>(null);

  const [seatDetailsLoading, setSeatDetailsLoading] = useState(false);
  const [seatDetails, setSeatDetails] = useState<SeatMaterialsResponse | null>(null);

  const [transactionOpen, setTransactionOpen] = useState(false);
  const [transactionInitialValues, setTransactionInitialValues] =
    useState<TransactionFormInitialValues>();

  const [isEditMode, setIsEditMode] = useState(false);
  const [editorZones, setEditorZones] = useState<CanvasZone[]>([]);
  const [editCanvasWidth, setEditCanvasWidth] = useState(1200);
  const [editCanvasHeight, setEditCanvasHeight] = useState(800);
  const [editBgImageUrl, setEditBgImageUrl] = useState('');
  const [editSaving, setEditSaving] = useState(false);
  const [creatingPlan, setCreatingPlan] = useState(false);
  const [renamingPlan, setRenamingPlan] = useState(false);
  const [renameDialogOpen, setRenameDialogOpen] = useState(false);
  const [renameDraft, setRenameDraft] = useState('');
  const [archivingPlan, setArchivingPlan] = useState(false);
  const [restoringPlan, setRestoringPlan] = useState(false);
  const [testingBgImage, setTestingBgImage] = useState(false);
  const [bgImageTestState, setBgImageTestState] = useState<'idle' | 'success' | 'error'>('idle');
  const [bgImageTestMessage, setBgImageTestMessage] = useState<string | null>(null);
  const [isBgDropActive, setIsBgDropActive] = useState(false);

  const nextTempIdRef = useRef(-1);
  const creatingPlanRef = useRef(false);
  const bgFileInputRef = useRef<HTMLInputElement | null>(null);

  const nextTempId = () => {
    const id = nextTempIdRef.current;
    nextTempIdRef.current -= 1;
    return id;
  };

  const viewZones = useMemo<CanvasZone[]>(() => {
    if (!planDetails) return [];
    return planDetails.zones.map((zone) => ({
      id: zone.id,
      label: zone.label,
      department_id: zone.department_id,
      department_name: zone.department_name,
      department_code: zone.department_code,
      x: zone.x,
      y: zone.y,
      width: zone.width,
      height: zone.height,
      color: zone.color,
      seats: zone.seats.map((seat) => ({ ...seat })),
    }));
  }, [planDetails]);

  const activeZones = isEditMode ? editorZones : viewZones;
  const activePlanWidth = isEditMode ? editCanvasWidth : (planDetails?.width ?? 1200);
  const activePlanHeight = isEditMode ? editCanvasHeight : (planDetails?.height ?? 800);
  const rawBgImageUrl = isEditMode ? editBgImageUrl || null : (planDetails?.bg_image_url ?? null);
  const activeBgImageUrl = isLikelyDirectImageUrl(rawBgImageUrl) ? rawBgImageUrl : null;

  const hasInvalidEditBackgroundUrl =
    isEditMode && !!editBgImageUrl.trim() && !isLikelyDirectImageUrl(editBgImageUrl);

  const canPreviewEditBackground =
    isEditMode && !!editBgImageUrl.trim() && isLikelyDirectImageUrl(editBgImageUrl);

  const selectedZone = useMemo(
    () => activeZones.find((zone) => zone.id === selectedZoneId) || null,
    [activeZones, selectedZoneId],
  );

  const selectedSeatContext = useMemo(() => {
    for (const zone of activeZones) {
      const seat = zone.seats.find((item) => item.id === selectedSeatId);
      if (seat) return { zone, seat };
    }
    return null;
  }, [activeZones, selectedSeatId]);

  const selectedSeat = selectedSeatContext?.seat || null;

  const selectedPlanSummary = useMemo(
    () => plans.find((plan) => String(plan.id) === selectedPlanId) || null,
    [plans, selectedPlanId],
  );

  const selectedPlanLabel = selectedPlanSummary
    ? `${selectedPlanSummary.name} (Floor ${selectedPlanSummary.floor})`
    : 'this floor plan';

  const employeesForSelectedZone = useMemo(() => {
    if (!selectedZone?.department_id) return [];
    return employees.filter((employee) => employee.department_id === selectedZone.department_id);
  }, [employees, selectedZone]);

  const seatStats = useMemo(() => {
    const allSeats = activeZones.flatMap((zone) => zone.seats);
    const occupied = allSeats.filter((seat) => !!seat.employee_id).length;
    const lowStock = allSeats.filter((seat) => !!seat.employee_id && seat.has_low_stock).length;

    return {
      total: allSeats.length,
      occupied,
      lowStock,
    };
  }, [activeZones]);

  const loadPlanDetails = useCallback(
    async (planId: string) => {
      if (!planId) return;

      setPlanLoading(true);
      try {
        const planRes = await api.get(`/floor-plans/${planId}`);
        const details = planRes.data as FloorPlanDetails;
        setPlanDetails(details);

        setSelectedSeatId((previousSeatId) => {
          if (!previousSeatId) return previousSeatId;
          const seatStillExists = details.zones.some((zone) =>
            zone.seats.some((seat) => seat.id === previousSeatId),
          );
          if (!seatStillExists) {
            setSeatDetails(null);
            return null;
          }
          return previousSeatId;
        });
      } catch {
        enqueueSnackbar('Failed to load floor plan data', { variant: 'error' });
      } finally {
        setPlanLoading(false);
      }
    },
    [enqueueSnackbar],
  );

  useEffect(() => {
    const loadCompanies = async () => {
      setLoading(true);
      try {
        const companiesRes = await api.get('/companies', { params: { limit: 500 } });
        const rows = readList<CompanyOption>(companiesRes.data);
        setCompanies(rows);

        // Keep a neutral initial view to avoid auto-opening data for the first company.
        const defaultCompanyId = '';

        setSelectedCompanyId(defaultCompanyId);
      } catch {
        enqueueSnackbar('Failed to load companies', { variant: 'error' });
      } finally {
        setLoading(false);
      }
    };

    loadCompanies();
  }, [enqueueSnackbar]);

  useEffect(() => {
    if (!selectedCompanyId) {
      setPlans([]);
      setSelectedPlanId('');
      setPlanDetails(null);
      setDepartments([]);
      setEmployees([]);
      return;
    }

    const loadDependencies = async () => {
      try {
        const [plansRes, departmentsRes, employeesRes] = await Promise.all([
          api.get('/floor-plans', {
            params: {
              company_id: Number.parseInt(selectedCompanyId, 10),
              limit: 100,
              show_archived_only: showArchivedPlans ? 'true' : 'false',
            },
          }),
          api.get('/departments', {
            params: {
              company_id: Number.parseInt(selectedCompanyId, 10),
              limit: 500,
            },
          }),
          api.get('/employees', {
            params: {
              company_id: Number.parseInt(selectedCompanyId, 10),
              limit: 500,
            },
          }),
        ]);

        const planRows = readList<FloorPlanSummary>(plansRes.data);
        setPlans(planRows);

        const departmentRows = readList<DepartmentOption>(departmentsRes.data);
        setDepartments(departmentRows);

        const employeeRows = readList<EmployeeOption>(employeesRes.data);
        setEmployees(employeeRows);

        if (planRows.length === 0) {
          setSelectedPlanId('');
          setPlanDetails(null);
          setIsEditMode(false);
          return;
        }

        const hasCurrentPlan = planRows.some((plan) => String(plan.id) === selectedPlanId);
        setSelectedPlanId(hasCurrentPlan ? selectedPlanId : String(planRows[0].id));
      } catch {
        enqueueSnackbar('Failed to load floor plan dependencies', { variant: 'error' });
      }
    };

    loadDependencies();
  }, [enqueueSnackbar, selectedCompanyId, selectedPlanId, showArchivedPlans]);

  useEffect(() => {
    if (!selectedPlanId) return;
    loadPlanDetails(selectedPlanId);
  }, [loadPlanDetails, selectedPlanId]);

  useEffect(() => {
    setRenameDialogOpen(false);
    setRenameDraft('');
  }, [selectedCompanyId, selectedPlanId]);

  useEffect(() => {
    if (isEditMode || !selectedSeatId || selectedSeatId < 1) {
      setSeatDetails(null);
      return;
    }

    const loadSeatDetails = async () => {
      setSeatDetailsLoading(true);
      try {
        const response = await api.get(`/floor-seats/${selectedSeatId}/materials`);
        setSeatDetails(response.data as SeatMaterialsResponse);
      } catch {
        enqueueSnackbar('Failed to load seat details', { variant: 'error' });
      } finally {
        setSeatDetailsLoading(false);
      }
    };

    loadSeatDetails();
  }, [enqueueSnackbar, isEditMode, selectedSeatId]);

  const enterEditMode = () => {
    if (!canEditLayout || !planDetails) return;

    setIsEditMode(true);
    setEditorZones(cloneZones(planDetails.zones));
    setEditCanvasWidth(planDetails.width);
    setEditCanvasHeight(planDetails.height);
    setEditBgImageUrl(planDetails.bg_image_url || '');
    setSelectedZoneId(planDetails.zones[0]?.id || null);
    setSelectedSeatId(null);
    setSeatDetails(null);
  };

  const cancelEditMode = () => {
    setIsEditMode(false);
    setEditorZones([]);
    setSelectedZoneId(null);
    setSelectedSeatId(null);
  };

  const updateZoneInEditor = (zoneId: number, updater: (zone: CanvasZone) => CanvasZone) => {
    setEditorZones((prev) => prev.map((zone) => (zone.id === zoneId ? updater(zone) : zone)));
  };

  const handleMoveZone = (zoneId: number, x: number, y: number) => {
    if (!isEditMode) return;
    updateZoneInEditor(zoneId, (zone) => ({ ...zone, x, y }));
  };

  const handleResizeZone = (
    zoneId: number,
    x: number,
    y: number,
    width: number,
    height: number,
  ) => {
    if (!isEditMode) return;

    updateZoneInEditor(zoneId, (zone) => ({
      ...zone,
      x,
      y,
      width,
      height,
      seats: zone.seats.map((seat) => {
        const minSeatX = x + 6;
        const maxSeatX = x + Math.max(width - 62, 6);
        const minSeatY = y + 36;
        const maxSeatY = y + Math.max(height - 42, 36);
        return {
          ...seat,
          x: Math.min(Math.max(seat.x, minSeatX), maxSeatX),
          y: Math.min(Math.max(seat.y, minSeatY), maxSeatY),
        };
      }),
    }));
  };

  const handleMoveSeat = (zoneId: number, seatId: number, x: number, y: number) => {
    if (!isEditMode) return;
    updateZoneInEditor(zoneId, (zone) => ({
      ...zone,
      seats: zone.seats.map((seat) => (seat.id === seatId ? { ...seat, x, y } : seat)),
    }));
  };

  const addZone = () => {
    if (!isEditMode) return;
    const newZoneId = nextTempId();

    const defaultDepartment = departments[0];
    const newZone: CanvasZone = {
      id: newZoneId,
      label: `Zone ${editorZones.length + 1}`,
      department_id: defaultDepartment?.id || null,
      department_name: defaultDepartment?.name || null,
      department_code: defaultDepartment?.code || null,
      x: 40,
      y: 40,
      width: 260,
      height: 170,
      color: '#3b82f6',
      seats: [],
    };

    setEditorZones((prev) => [...prev, newZone]);
    setSelectedZoneId(newZoneId);
    setSelectedSeatId(null);
  };

  const addSeat = () => {
    if (!isEditMode || selectedZoneId === null) return;

    const newSeatId = nextTempId();

    updateZoneInEditor(selectedZoneId, (zone) => {
      const nextPosition = getSeatPositionInZone(zone, zone.seats.length);
      const newSeat: CanvasSeat = {
        id: newSeatId,
        label: `S-${zone.seats.length + 1}`,
        x: nextPosition.x,
        y: nextPosition.y,
        status: 'empty',
        employee_id: null,
        employee_name: null,
        employee_code: null,
        has_low_stock: false,
      };

      return {
        ...zone,
        seats: [...zone.seats, newSeat],
      };
    });

    setSelectedSeatId(newSeatId);
  };

  const removeSelectedZone = () => {
    if (!isEditMode || selectedZoneId === null) return;

    // Prevent deleting zones that have seats
    if (selectedZone && selectedZone.seats.length > 0) {
      enqueueSnackbar(
        `Cannot delete zone "${selectedZone.label}" because it contains ${selectedZone.seats.length} seat(s). Remove all seats first.`,
        { variant: 'warning' },
      );
      return;
    }

    setEditorZones((prev) => prev.filter((zone) => zone.id !== selectedZoneId));
    setSelectedZoneId(null);
    setSelectedSeatId(null);
  };

  const removeSelectedSeat = () => {
    if (!isEditMode || selectedZoneId === null || selectedSeatId === null) return;

    // Prevent deleting occupied seats
    if (selectedSeat?.employee_id) {
      enqueueSnackbar(
        `Cannot delete seat "${selectedSeat.label}" because it is occupied by ${selectedSeat.employee_name}. Unassign the employee first.`,
        { variant: 'warning' },
      );
      return;
    }

    updateZoneInEditor(selectedZoneId, (zone) => ({
      ...zone,
      seats: zone.seats.filter((seat) => seat.id !== selectedSeatId),
    }));
    setSelectedSeatId(null);
  };

  const updateSelectedZoneField = (field: 'label' | 'color' | 'department_id', value: string) => {
    if (!isEditMode || selectedZoneId === null) return;

    updateZoneInEditor(selectedZoneId, (zone) => {
      if (field === 'label') {
        return { ...zone, label: value };
      }

      if (field === 'color') {
        return { ...zone, color: value };
      }

      const departmentId = value ? Number.parseInt(value, 10) : null;
      const department = departments.find((item) => item.id === departmentId) || null;

      return {
        ...zone,
        department_id: departmentId,
        department_name: department?.name || null,
        department_code: department?.code || null,
        seats: zone.seats.map((seat) => {
          if (!seat.employee_id) return seat;
          const employee = employees.find((item) => item.id === seat.employee_id) || null;
          if (!employee || employee.department_id !== departmentId) {
            return {
              ...seat,
              employee_id: null,
              employee_name: null,
              employee_code: null,
              status: 'empty',
            };
          }
          return seat;
        }),
      };
    });
  };

  const updateSelectedSeatField = (field: 'label' | 'employee_id', value: string) => {
    if (!isEditMode || selectedZoneId === null || selectedSeatId === null) return;

    updateZoneInEditor(selectedZoneId, (zone) => ({
      ...zone,
      seats: zone.seats.map((seat) => {
        if (seat.id !== selectedSeatId) return seat;

        if (field === 'label') {
          return { ...seat, label: value };
        }

        const employeeId = value ? Number.parseInt(value, 10) : null;
        const employee = employees.find((item) => item.id === employeeId) || null;

        return {
          ...seat,
          employee_id: employeeId,
          employee_name: employee ? `${employee.first_name} ${employee.last_name}` : null,
          employee_code: employee?.employee_code || null,
          status: employee ? 'occupied' : 'empty',
        };
      }),
    }));
  };

  const saveLayout = async () => {
    if (!isEditMode || !selectedPlanId) return;

    if (hasInvalidEditBackgroundUrl) {
      enqueueSnackbar('Use a direct image URL ending in .png, .jpg, .jpeg, .webp, .gif, or .svg', {
        variant: 'warning',
      });
      return;
    }

    setEditSaving(true);
    const safeWidth = Math.max(editCanvasWidth, 600);
    const safeHeight = Math.max(editCanvasHeight, 400);

    setEditCanvasWidth(safeWidth);
    setEditCanvasHeight(safeHeight);

    try {
      await api.put(`/floor-plans/${selectedPlanId}`, {
        width: safeWidth,
        height: safeHeight,
        bg_image_url: editBgImageUrl || null,
      });

      await api.put(`/floor-plans/${selectedPlanId}/layout`, {
        zones: editorZones.map((zone) => ({
          label: zone.label.trim() || 'Zone',
          department_id: zone.department_id,
          x: Math.round(zone.x),
          y: Math.round(zone.y),
          width: Math.max(Math.round(zone.width), 120),
          height: Math.max(Math.round(zone.height), 90),
          color: zone.color,
          seats: zone.seats.map((seat) => ({
            label: seat.label.trim() || 'Seat',
            x: Math.round(seat.x),
            y: Math.round(seat.y),
            status: seat.employee_id ? 'occupied' : 'empty',
            employee_id: seat.employee_id,
          })),
        })),
      });

      enqueueSnackbar('Floor plan layout saved successfully', { variant: 'success' });

      setIsEditMode(false);
      setSelectedSeatId(null);
      setSelectedZoneId(null);
      setSeatDetails(null);
      await loadPlanDetails(selectedPlanId);
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { error?: string } } };
      enqueueSnackbar(axiosErr.response?.data?.error || 'Failed to save floor plan layout', {
        variant: 'error',
      });
    } finally {
      setEditSaving(false);
    }
  };

  const archiveSelectedFloorPlan = async () => {
    if (!canDeletePlan || !selectedPlanId || !selectedCompanyId || archivingPlan) return;

    setArchivingPlan(true);
    try {
      await api.delete(`/floor-plans/${selectedPlanId}`);

      const refreshedPlansRes = await api.get('/floor-plans', {
        params: {
          company_id: Number.parseInt(selectedCompanyId, 10),
          limit: 100,
        },
      });

      const refreshedPlans = readList<FloorPlanSummary>(refreshedPlansRes.data);
      setPlans(refreshedPlans);
      setIsEditMode(false);
      setEditorZones([]);
      setSelectedSeatId(null);
      setSelectedZoneId(null);
      setSeatDetails(null);

      if (refreshedPlans.length === 0) {
        setSelectedPlanId('');
        setPlanDetails(null);
      } else {
        const nextPlanId = String(refreshedPlans[0].id);
        setSelectedPlanId(nextPlanId);
        await loadPlanDetails(nextPlanId);
      }

      enqueueSnackbar('Floor plan archived successfully', { variant: 'success' });
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { error?: string } } };
      enqueueSnackbar(axiosErr.response?.data?.error || 'Failed to archive floor plan', {
        variant: 'error',
      });
    } finally {
      setArchivingPlan(false);
    }
  };

  const restoreSelectedFloorPlan = async () => {
    if (!canDeletePlan || !selectedPlanId || !selectedCompanyId || restoringPlan) return;

    setRestoringPlan(true);
    try {
      await api.put(`/floor-plans/${selectedPlanId}/restore`);

      const refreshedPlansRes = await api.get('/floor-plans', {
        params: {
          company_id: Number.parseInt(selectedCompanyId, 10),
          limit: 100,
          show_archived_only: 'false',
        },
      });

      const refreshedPlans = readList<FloorPlanSummary>(refreshedPlansRes.data);
      setPlans(refreshedPlans);
      setShowArchivedPlans(false);
      setSelectedPlanId(selectedPlanId);
      await loadPlanDetails(selectedPlanId);

      enqueueSnackbar('Floor plan restored successfully', { variant: 'success' });
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { error?: string } } };
      enqueueSnackbar(axiosErr.response?.data?.error || 'Failed to restore floor plan', {
        variant: 'error',
      });
    } finally {
      setRestoringPlan(false);
    }
  };

  const createFloorPlan = async () => {
    if (!canEditLayout || !selectedCompanyId || creatingPlan || creatingPlanRef.current) return;

    creatingPlanRef.current = true;
    setCreatingPlan(true);
    try {
      const companyId = Number.parseInt(selectedCompanyId, 10);

      const activePlansRes = await api.get('/floor-plans', {
        params: {
          company_id: companyId,
          limit: 500,
        },
      });

      const existingNames = new Set(
        readList<FloorPlanSummary>(activePlansRes.data).map((plan) => plan.name.toLowerCase()),
      );

      let index = 1;
      let nextName = 'New Floor Plan';
      while (existingNames.has(nextName.toLowerCase())) {
        index += 1;
        nextName = `New Floor Plan ${index}`;
      }

      let response: { data?: { floor_plan?: { id?: number; name?: string } } };

      try {
        response = await api.post('/floor-plans', {
          company_id: companyId,
          name: nextName,
          floor: 1,
          width: 1200,
          height: 800,
          zones: [],
        });
      } catch (err: unknown) {
        const axiosErr = err as { response?: { status?: number; data?: { error?: string } } };
        if (axiosErr.response?.status !== 409) {
          throw err;
        }

        // Rare race/conflict fallback: refresh active names and retry once with next available friendly name.
        const refreshedPlansRes = await api.get('/floor-plans', {
          params: {
            company_id: companyId,
            limit: 500,
          },
        });

        const refreshedNames = new Set(
          readList<FloorPlanSummary>(refreshedPlansRes.data).map((plan) => plan.name.toLowerCase()),
        );

        let retryIndex = 1;
        let retryName = 'New Floor Plan';
        while (refreshedNames.has(retryName.toLowerCase())) {
          retryIndex += 1;
          retryName = `New Floor Plan ${retryIndex}`;
        }

        response = await api.post('/floor-plans', {
          company_id: companyId,
          name: retryName,
          floor: 1,
          width: 1200,
          height: 800,
          zones: [],
        });
      }

      const createdId = response.data?.floor_plan?.id;
      const createdName = response.data?.floor_plan?.name;
      enqueueSnackbar('Floor plan created. Click Edit Layout to start designing.', {
        variant: 'success',
      });

      if (createdName) {
        setBgImageTestState('idle');
        setBgImageTestMessage(null);
      }

      if (createdId) {
        setSelectedPlanId(String(createdId));
      }
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { error?: string } } };
      enqueueSnackbar(axiosErr.response?.data?.error || 'Failed to create floor plan', {
        variant: 'error',
      });
    } finally {
      creatingPlanRef.current = false;
      setCreatingPlan(false);
    }
  };

  const openRenameFloorPlanDialog = () => {
    if (!canEditLayout || !selectedPlanId || !selectedCompanyId || renamingPlan) return;

    const currentName = selectedPlanSummary?.name || planDetails?.name || '';
    setRenameDraft(currentName);
    setRenameDialogOpen(true);
  };

  const renameSelectedFloorPlan = async () => {
    if (!canEditLayout || !selectedPlanId || !selectedCompanyId || renamingPlan) return;

    const currentName = selectedPlanSummary?.name || planDetails?.name || '';
    const nextName = renameDraft.trim();

    if (!nextName) {
      enqueueSnackbar('Floor plan name cannot be empty.', { variant: 'warning' });
      return;
    }

    if (nextName === currentName) {
      setRenameDialogOpen(false);
      return;
    }

    setRenamingPlan(true);
    try {
      const response = await api.put(`/floor-plans/${selectedPlanId}`, {
        name: nextName,
      });

      const updatedName =
        (response.data as { floor_plan?: { name?: string } })?.floor_plan?.name || nextName;

      setPlans((prev) =>
        prev.map((plan) =>
          String(plan.id) === selectedPlanId
            ? {
                ...plan,
                name: updatedName,
              }
            : plan,
        ),
      );

      setPlanDetails((prev) =>
        prev && String(prev.id) === selectedPlanId
          ? {
              ...prev,
              name: updatedName,
            }
          : prev,
      );

      setRenameDialogOpen(false);
      setRenameDraft(updatedName);
      enqueueSnackbar('Floor plan renamed successfully.', { variant: 'success' });
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { error?: string } } };
      enqueueSnackbar(axiosErr.response?.data?.error || 'Failed to rename floor plan', {
        variant: 'error',
      });
    } finally {
      setRenamingPlan(false);
    }
  };

  const applyBackgroundImageFile = (file: File) => {
    if (!file.type.startsWith('image/')) {
      enqueueSnackbar('Only image files are supported.', { variant: 'warning' });
      return;
    }

    const maxBytes = 5 * 1024 * 1024;
    if (file.size > maxBytes) {
      enqueueSnackbar('Image is too large. Please use a file smaller than 5MB.', {
        variant: 'warning',
      });
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result;
      if (typeof result !== 'string' || !result.startsWith('data:image/')) {
        enqueueSnackbar('Could not read image file.', { variant: 'error' });
        return;
      }

      setEditBgImageUrl(result);
      setBgImageTestState('success');
      setBgImageTestMessage('Local image ready. Preview shown below and can be saved with layout.');
      enqueueSnackbar('Image loaded from local file.', { variant: 'success' });
    };
    reader.onerror = () => {
      enqueueSnackbar('Failed to read image file.', { variant: 'error' });
    };
    reader.readAsDataURL(file);
  };

  const testBackgroundImageUrl = async () => {
    const value = editBgImageUrl.trim();

    if (!value) {
      setBgImageTestState('error');
      setBgImageTestMessage('Enter an image URL first.');
      enqueueSnackbar('Enter an image URL first.', { variant: 'warning' });
      return;
    }

    if (isLocalFilePathInput(value)) {
      const message =
        'Local file paths are blocked by browsers. Use Upload Image or drag-and-drop instead.';
      setBgImageTestState('error');
      setBgImageTestMessage(message);
      enqueueSnackbar(message, { variant: 'warning' });
      return;
    }

    if (!isLikelyDirectImageUrl(value)) {
      const message =
        'URL does not look like a direct image link. Use a URL ending in .png, .jpg, .jpeg, .gif, .webp, or .svg.';
      setBgImageTestState('error');
      setBgImageTestMessage(message);
      enqueueSnackbar(message, { variant: 'warning' });
      return;
    }

    setTestingBgImage(true);
    setBgImageTestState('idle');
    setBgImageTestMessage(null);

    try {
      const canLoad = await new Promise<boolean>((resolve) => {
        const image = new window.Image();
        let settled = false;

        const finish = (ok: boolean) => {
          if (settled) return;
          settled = true;
          resolve(ok);
        };

        const timer = window.setTimeout(() => finish(false), 7000);

        image.onload = () => {
          window.clearTimeout(timer);
          finish(true);
        };
        image.onerror = () => {
          window.clearTimeout(timer);
          finish(false);
        };

        image.src = value;
      });

      if (canLoad) {
        setBgImageTestState('success');
        setBgImageTestMessage(
          'Image loaded successfully. This URL can be used as a canvas background.',
        );
        enqueueSnackbar('Background image URL test passed.', { variant: 'success' });
      } else {
        const message =
          'Could not load image from this URL. Ensure it is a direct image link and remote host allows image loading.';
        setBgImageTestState('error');
        setBgImageTestMessage(message);
        enqueueSnackbar(message, { variant: 'error' });
      }
    } finally {
      setTestingBgImage(false);
    }
  };

  const createStarterLayout = () => {
    if (!canEditLayout || !planDetails || isEditMode || planDetails.zones.length > 0) return;

    const zoneId = nextTempId();
    const zoneWidth = Math.min(420, Math.max(planDetails.width - 96, 180));
    const zoneHeight = Math.min(240, Math.max(planDetails.height - 120, 130));
    const defaultDepartment = departments[0];

    const starterZone: CanvasZone = {
      id: zoneId,
      label: 'Starter Zone',
      department_id: defaultDepartment?.id || null,
      department_name: defaultDepartment?.name || null,
      department_code: defaultDepartment?.code || null,
      x: 48,
      y: 48,
      width: zoneWidth,
      height: zoneHeight,
      color: '#2563eb',
      seats: [],
    };

    const starterSeats: CanvasSeat[] = Array.from({ length: 6 }, (_, index) => {
      const seatId = nextTempId();
      const nextPosition = getSeatPositionInZone(starterZone, index);
      return {
        id: seatId,
        label: `S-${index + 1}`,
        x: nextPosition.x,
        y: nextPosition.y,
        status: 'empty',
        employee_id: null,
        employee_name: null,
        employee_code: null,
        has_low_stock: false,
      };
    });

    setIsEditMode(true);
    setEditCanvasWidth(planDetails.width);
    setEditCanvasHeight(planDetails.height);
    setEditBgImageUrl(planDetails.bg_image_url || '');
    setEditorZones([{ ...starterZone, seats: starterSeats }]);
    setSelectedZoneId(zoneId);
    setSelectedSeatId(starterSeats[0]?.id || null);
    setSeatDetails(null);

    enqueueSnackbar('Starter layout added. Click Save Layout to persist it.', {
      variant: 'info',
    });
  };

  const openTransaction = (type: 'issue' | 'return') => {
    if (
      !selectedSeatContext ||
      !planDetails ||
      !selectedSeatContext.seat.employee_id ||
      !selectedSeatContext.zone.department_id
    ) {
      enqueueSnackbar('Assign an employee to this seat before creating transactions.', {
        variant: 'warning',
      });
      return;
    }

    setTransactionInitialValues({
      type,
      company_id: String(planDetails.company_id),
      department_id: String(selectedSeatContext.zone.department_id),
      employee_id: String(selectedSeatContext.seat.employee_id),
    });
    setTransactionOpen(true);
  };

  if (loading) {
    return <div className="text-sm text-muted-foreground">Loading floor plan workspace...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
          <MapPinned className="size-6 text-primary-500" />
          Interactive Floor Plan
        </h1>
        <p className="text-sm text-muted-foreground">
          Drag zones and seats on canvas, assign employees to seats, and trigger issue or return
          transactions directly from seat context.
        </p>
      </div>

      <Card className="py-4">
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
            <div className="space-y-2">
              <Label htmlFor="company">Company</Label>
              <select
                id="company"
                className="w-full h-9 rounded-lg border border-border bg-background px-3 text-sm"
                value={selectedCompanyId}
                aria-label="Company"
                title="Company"
                onChange={(event) => {
                  setSelectedCompanyId(event.target.value);
                  setSelectedSeatId(null);
                  setSelectedZoneId(null);
                  setIsEditMode(false);
                }}
              >
                <option value="">Select company...</option>
                {companies.map((company) => (
                  <option key={company.id} value={company.id}>
                    {company.name} ({company.code})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="floor-plan">Floor Plan</Label>
              <select
                id="floor-plan"
                className="w-full h-9 rounded-lg border border-border bg-background px-3 text-sm"
                value={selectedPlanId}
                aria-label="Floor plan"
                title="Floor plan"
                onChange={(event) => {
                  setSelectedPlanId(event.target.value);
                  setSelectedSeatId(null);
                  setSelectedZoneId(null);
                  setIsEditMode(false);
                }}
                disabled={!selectedCompanyId || plans.length === 0}
              >
                {!selectedCompanyId && <option value="">Select company first</option>}
                {selectedCompanyId && plans.length === 0 && (
                  <option value="">
                    {showArchivedPlans ? 'No archived floor plans' : 'No floor plans found'}
                  </option>
                )}
                {plans.map((plan) => {
                  const displayName = plan.name.includes('[archived-') ? plan.name : plan.name;
                  return (
                    <option key={plan.id} value={plan.id}>
                      {displayName} - Floor {plan.floor}
                    </option>
                  );
                })}
              </select>
            </div>

            {selectedCompanyId && (
              <div className="flex items-end gap-2 pb-0.5">
                <div className="flex items-center gap-2">
                  <input
                    id="show-archived"
                    type="checkbox"
                    title="Show archived floor plans"
                    checked={showArchivedPlans}
                    onChange={(event) => {
                      setShowArchivedPlans(event.target.checked);
                      setSelectedPlanId('');
                      setSelectedSeatId(null);
                      setSelectedZoneId(null);
                      setIsEditMode(false);
                    }}
                    className="rounded border-border"
                  />
                  <Label htmlFor="show-archived" className="text-xs cursor-pointer">
                    Show archived
                  </Label>
                </div>
              </div>
            )}

            {isEditMode && (
              <>
                <div className="space-y-2">
                  <Label htmlFor="canvas-width">Canvas Width</Label>
                  <Input
                    id="canvas-width"
                    type="number"
                    min={600}
                    value={editCanvasWidth}
                    onChange={(event) => setEditCanvasWidth(toInt(event.target.value, 1200))}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="canvas-height">Canvas Height</Label>
                  <Input
                    id="canvas-height"
                    type="number"
                    min={400}
                    value={editCanvasHeight}
                    onChange={(event) => setEditCanvasHeight(toInt(event.target.value, 800))}
                  />
                </div>
              </>
            )}
          </div>

          {isEditMode && (
            <div className="space-y-2">
              <Label htmlFor="bg-url">Background Image URL</Label>
              <div className="flex flex-col md:flex-row gap-2">
                <Input
                  id="bg-url"
                  value={editBgImageUrl}
                  onChange={(event) => {
                    setEditBgImageUrl(event.target.value);
                    setBgImageTestState('idle');
                    setBgImageTestMessage(null);
                  }}
                  placeholder="https://example.com/floor-plan.png"
                />
                <Button
                  size="sm"
                  type="button"
                  variant="outline"
                  onClick={testBackgroundImageUrl}
                  disabled={!editBgImageUrl.trim() || testingBgImage}
                >
                  {testingBgImage ? 'Testing...' : 'Test Image URL'}
                </Button>
                <Button
                  size="sm"
                  type="button"
                  variant="secondary"
                  onClick={() => bgFileInputRef.current?.click()}
                >
                  Upload Image
                </Button>
              </div>
              <input
                ref={bgFileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                aria-label="Upload floor plan background image"
                title="Upload floor plan background image"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) applyBackgroundImageFile(file);
                  event.currentTarget.value = '';
                }}
              />
              <div
                className={`rounded-lg border border-dashed px-3 py-3 text-xs ${
                  isBgDropActive
                    ? 'border-primary-500 bg-primary-50 dark:bg-primary-500/10 text-primary-700 dark:text-primary-300'
                    : 'border-border text-muted-foreground'
                }`}
                onDragOver={(event) => {
                  event.preventDefault();
                  setIsBgDropActive(true);
                }}
                onDragLeave={(event) => {
                  event.preventDefault();
                  setIsBgDropActive(false);
                }}
                onDrop={(event) => {
                  event.preventDefault();
                  setIsBgDropActive(false);
                  const file = event.dataTransfer.files?.[0];
                  if (file) applyBackgroundImageFile(file);
                }}
              >
                Drag and drop an image file here (or use Upload Image).
              </div>
              <p className="text-xs text-muted-foreground">
                Use a direct image link (for example .png/.jpg) or upload a local image. Website
                page URLs will not render as canvas backgrounds.
              </p>
              {hasInvalidEditBackgroundUrl && (
                <p className="text-xs text-warning-600 dark:text-warning-400">
                  The current URL does not look like a direct image file link.
                </p>
              )}
              {canPreviewEditBackground && (
                <div className="rounded-lg border border-border bg-background/30 p-3 space-y-2">
                  <p className="text-xs text-muted-foreground">Background preview</p>
                  <img
                    src={editBgImageUrl}
                    alt="Floor plan background preview"
                    className="max-h-48 w-full object-contain rounded border border-border bg-background"
                  />
                </div>
              )}
              {bgImageTestState !== 'idle' && bgImageTestMessage && (
                <p
                  className={`text-xs ${
                    bgImageTestState === 'success'
                      ? 'text-success-600 dark:text-success-400'
                      : 'text-error-600 dark:text-error-400'
                  }`}
                >
                  {bgImageTestMessage}
                </p>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            {!isEditMode && canEditLayout && (
              <>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={createFloorPlan}
                  disabled={!selectedCompanyId || creatingPlan}
                >
                  <Plus className="size-4" />
                  {creatingPlan ? 'Creating...' : 'Create Floor Plan'}
                </Button>
                <Button size="sm" onClick={enterEditMode} disabled={!selectedPlanId}>
                  <PencilLine className="size-4" />
                  Edit Layout
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={openRenameFloorPlanDialog}
                  disabled={!selectedPlanId || renamingPlan}
                >
                  <PencilLine className="size-4" />
                  {renamingPlan ? 'Renaming...' : 'Rename Floor Plan'}
                </Button>
                {canDeletePlan && (
                  <>
                    {selectedPlanSummary?.is_active ? (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={archiveSelectedFloorPlan}
                        disabled={!selectedPlanId || archivingPlan}
                      >
                        <Trash2 className="size-4" />
                        {archivingPlan ? 'Archiving...' : 'Archive Floor Plan'}
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={restoreSelectedFloorPlan}
                        disabled={!selectedPlanId || restoringPlan}
                      >
                        <Trash2 className="size-4" />
                        {restoringPlan ? 'Restoring...' : 'Restore Floor Plan'}
                      </Button>
                    )}
                  </>
                )}
                {selectedPlanId && planDetails && planDetails.zones.length === 0 && (
                  <Button size="sm" variant="secondary" onClick={createStarterLayout}>
                    <Plus className="size-4" />
                    Start With Template
                  </Button>
                )}
              </>
            )}

            {isEditMode && (
              <>
                <Button size="sm" variant="secondary" onClick={addZone}>
                  <Plus className="size-4" />
                  Add Zone
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={addSeat}
                  disabled={selectedZoneId === null}
                >
                  <Plus className="size-4" />
                  Add Seat
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={removeSelectedSeat}
                  disabled={!selectedSeat}
                >
                  <Trash2 className="size-4" />
                  Remove Seat
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={removeSelectedZone}
                  disabled={!selectedZone}
                >
                  <Trash2 className="size-4" />
                  Remove Zone
                </Button>
                <Button size="sm" onClick={saveLayout} disabled={editSaving}>
                  <Save className="size-4" />
                  {editSaving ? 'Saving...' : 'Save Layout'}
                </Button>
                <Button size="sm" variant="ghost" onClick={cancelEditMode}>
                  <XCircle className="size-4" />
                  Cancel
                </Button>
              </>
            )}

            {!isEditMode && !canEditLayout && (
              <p className="text-xs text-muted-foreground">
                Layout editing is available for Admin and Manager roles only.
              </p>
            )}

            {!isEditMode && canEditLayout && !selectedPlanId && (
              <p className="text-xs text-muted-foreground">
                Create a floor plan first, then click Edit Layout to modify zones and seats.
              </p>
            )}

            {isEditMode && !selectedZoneId && (
              <p className="text-xs text-muted-foreground">
                Select a zone in canvas before using Add Seat.
              </p>
            )}
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <Card className="xl:col-span-2 py-4">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Grip className="size-4 text-muted-foreground" />
              Seat Canvas
            </CardTitle>
            <CardDescription>
              {planDetails
                ? `${planDetails.name} · Floor ${planDetails.floor} · ${seatStats.occupied}/${seatStats.total} occupied`
                : 'Select a company and floor plan to start'}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {planLoading && <div className="text-sm text-muted-foreground">Loading layout...</div>}

            {!planLoading && !planDetails && (
              <div className="rounded-lg border border-dashed border-border px-4 py-8 text-sm text-muted-foreground text-center">
                No floor plan is available for the selected company.
              </div>
            )}

            {!planLoading && planDetails && activeZones.length === 0 && (
              <div className="rounded-lg border border-dashed border-border px-4 py-8 text-sm text-muted-foreground text-center">
                This floor plan has no zones yet.
              </div>
            )}

            {!planLoading && planDetails && (
              <FloorPlanCanvasEditor
                planWidth={activePlanWidth}
                planHeight={activePlanHeight}
                bgImageUrl={activeBgImageUrl}
                zones={activeZones}
                isEditMode={isEditMode}
                selectedZoneId={selectedZoneId}
                selectedSeatId={selectedSeatId}
                onSelectZone={setSelectedZoneId}
                onSelectSeat={setSelectedSeatId}
                onMoveZone={handleMoveZone}
                onResizeZone={handleResizeZone}
                onMoveSeat={handleMoveSeat}
              />
            )}

            {!planLoading && planDetails && (
              <p className="text-xs text-muted-foreground">
                💡 <strong>Navigation:</strong> Wheel to zoom · Left-click drag empty space to pan ·
                <strong>Edit:</strong> Drag zones to move · Use 8-directional handles to resize ·
                Works with non-rectangular layouts
              </p>
            )}

            <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-2">
                <span className="h-3 w-3 rounded border border-primary-300 bg-primary-100 dark:bg-primary-500/20" />
                Occupied ({seatStats.occupied})
              </span>
              <span className="inline-flex items-center gap-2">
                <span className="h-3 w-3 rounded border border-warning-400 bg-warning-100 dark:bg-warning-500/20" />
                Low stock ({seatStats.lowStock})
              </span>
              <span className="inline-flex items-center gap-2">
                <span className="h-3 w-3 rounded border border-dashed border-border bg-background" />
                Empty ({Math.max(seatStats.total - seatStats.occupied, 0)})
              </span>
            </div>
          </CardContent>
        </Card>

        <Card className="py-4">
          <CardHeader>
            <CardTitle>{isEditMode ? 'Edit Properties' : 'Seat Details'}</CardTitle>
            <CardDescription>
              {isEditMode
                ? 'Select a zone or seat in canvas to edit.'
                : selectedSeat
                  ? `Seat ${selectedSeat.label}`
                  : 'Select a seat from canvas'}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {isEditMode ? (
              <>
                {!selectedZone && (
                  <div className="rounded-lg border border-dashed border-border px-4 py-6 text-sm text-muted-foreground text-center">
                    Choose a zone in canvas to edit label, department, and color.
                  </div>
                )}

                {selectedZone && (
                  <>
                    <div className="space-y-2">
                      <Label htmlFor="zone-label">Zone Label</Label>
                      <Input
                        id="zone-label"
                        value={selectedZone.label}
                        onChange={(event) => updateSelectedZoneField('label', event.target.value)}
                      />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="zone-department">Department</Label>
                      <select
                        id="zone-department"
                        className="w-full h-9 rounded-lg border border-border bg-background px-3 text-sm"
                        value={selectedZone.department_id ?? ''}
                        aria-label="Zone department"
                        title="Zone department"
                        onChange={(event) =>
                          updateSelectedZoneField('department_id', event.target.value)
                        }
                      >
                        <option value="">No department</option>
                        {departments.map((department) => (
                          <option key={department.id} value={department.id}>
                            {department.name} ({department.code})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="zone-color">Zone Color</Label>
                      <Input
                        id="zone-color"
                        type="color"
                        value={selectedZone.color || '#3b82f6'}
                        onChange={(event) => updateSelectedZoneField('color', event.target.value)}
                        className="h-10 p-1"
                      />
                    </div>

                    <div className="border-t border-border pt-3 mt-3">
                      <p className="text-xs font-semibold text-muted-foreground mb-3">
                        Zone Dimensions & Position
                      </p>
                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <div className="rounded border border-border bg-card/60 px-2 py-2">
                          <p className="text-muted-foreground">X Position</p>
                          <p className="font-semibold">{selectedZone.x}px</p>
                        </div>
                        <div className="rounded border border-border bg-card/60 px-2 py-2">
                          <p className="text-muted-foreground">Y Position</p>
                          <p className="font-semibold">{selectedZone.y}px</p>
                        </div>
                        <div className="rounded border border-border bg-card/60 px-2 py-2">
                          <p className="text-muted-foreground">Width</p>
                          <p className="font-semibold">{selectedZone.width}px</p>
                        </div>
                        <div className="rounded border border-border bg-card/60 px-2 py-2">
                          <p className="text-muted-foreground">Height</p>
                          <p className="font-semibold">{selectedZone.height}px</p>
                        </div>
                      </div>
                      <p className="text-xs text-muted-foreground mt-2">
                        📌 Tip: Drag zones and use edge handles to resize. Hold Shift while dragging
                        for finer control.
                      </p>
                    </div>

                    {selectedSeat && (
                      <>
                        <div className="border-t border-border pt-4 space-y-3">
                          <p className="text-sm font-semibold">Seat Settings</p>

                          <div className="space-y-2">
                            <Label htmlFor="seat-label">Seat Label</Label>
                            <Input
                              id="seat-label"
                              value={selectedSeat.label}
                              onChange={(event) =>
                                updateSelectedSeatField('label', event.target.value)
                              }
                            />
                          </div>

                          <div className="space-y-2">
                            <Label htmlFor="seat-assignee">Assignee</Label>
                            <select
                              id="seat-assignee"
                              className="w-full h-9 rounded-lg border border-border bg-background px-3 text-sm"
                              value={selectedSeat.employee_id ?? ''}
                              aria-label="Seat assignee"
                              title="Seat assignee"
                              onChange={(event) =>
                                updateSelectedSeatField('employee_id', event.target.value)
                              }
                              disabled={!selectedZone.department_id}
                            >
                              <option value="">Unassigned</option>
                              {employeesForSelectedZone.map((employee) => (
                                <option key={employee.id} value={employee.id}>
                                  {employee.employee_code} - {employee.first_name}{' '}
                                  {employee.last_name}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div className="flex items-center justify-between text-xs text-muted-foreground">
                            <span>Canvas label: {labelForSeat(selectedSeat)}</span>
                            <Badge variant="secondary">
                              {selectedSeat.employee_id ? 'occupied' : 'empty'}
                            </Badge>
                          </div>
                        </div>
                      </>
                    )}
                  </>
                )}
              </>
            ) : (
              <>
                {!selectedSeat && (
                  <div className="rounded-lg border border-dashed border-border px-4 py-6 text-sm text-muted-foreground text-center">
                    Click an occupied or empty seat to inspect details.
                  </div>
                )}

                {selectedSeat && (
                  <>
                    <div className="rounded-lg border border-border bg-card/60 px-3 py-3 space-y-1">
                      <p className="text-sm font-semibold">
                        {selectedSeat.employee_name || 'Unassigned seat'}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {selectedSeatContext?.zone.department_name || 'No department'}
                      </p>
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <h4 className="text-sm font-semibold">Issued materials</h4>
                        {seatDetails?.has_low_stock && (
                          <span className="inline-flex items-center gap-1 text-warning-600 dark:text-warning-400 text-xs font-medium">
                            <AlertTriangle className="size-3.5" />
                            Low stock
                          </span>
                        )}
                      </div>

                      {seatDetailsLoading ? (
                        <p className="text-xs text-muted-foreground">Loading materials...</p>
                      ) : !seatDetails || seatDetails.issued_materials.length === 0 ? (
                        <p className="text-xs text-muted-foreground">
                          No issued materials for this seat.
                        </p>
                      ) : (
                        <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                          {seatDetails.issued_materials.map((item) => (
                            <div
                              key={item.material_id}
                              className="rounded-lg border border-border bg-card/40 px-3 py-2"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <p className="text-sm font-medium leading-tight">
                                  {item.material_name}
                                </p>
                                <p className="text-xs text-muted-foreground">
                                  {formatQuantity(item.net_quantity)} held
                                </p>
                              </div>
                              <p className="text-xs text-muted-foreground">{item.material_sku}</p>
                              {item.low_stock && (
                                <p className="text-xs text-warning-600 dark:text-warning-400 mt-1">
                                  Low stock in warehouse
                                </p>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-3 gap-2 pt-2">
                      <Button
                        size="sm"
                        variant="default"
                        disabled={
                          !canTransact ||
                          !selectedSeat.employee_id ||
                          !selectedSeatContext?.zone.department_id
                        }
                        onClick={() => openTransaction('issue')}
                      >
                        <Package2 className="size-3.5" />
                        Issue
                      </Button>
                      <Button
                        size="sm"
                        variant="success"
                        disabled={
                          !canTransact ||
                          !selectedSeat.employee_id ||
                          !selectedSeatContext?.zone.department_id
                        }
                        onClick={() => openTransaction('return')}
                      >
                        Return
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={!selectedSeat.employee_id}
                        onClick={() =>
                          selectedSeat.employee_id &&
                          navigate(`/employees/${selectedSeat.employee_id}`)
                        }
                      >
                        <UserRound className="size-3.5" />
                        View
                      </Button>
                    </div>

                    {!canTransact && (
                      <p className="text-xs text-muted-foreground">
                        Staff role is read-only for seat view and material visibility.
                      </p>
                    )}
                  </>
                )}
              </>
            )}
          </CardContent>
        </Card>
      </div>

      <Dialog
        open={renameDialogOpen}
        onOpenChange={(nextOpen: boolean) => {
          if (renamingPlan) return;
          setRenameDialogOpen(nextOpen);
          if (!nextOpen) setRenameDraft('');
        }}
      >
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Rename Floor Plan</DialogTitle>
            <DialogDescription>Update the name for {selectedPlanLabel}.</DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="rename-floor-plan-name">Floor Plan Name</Label>
            <Input
              id="rename-floor-plan-name"
              value={renameDraft}
              onChange={(event) => setRenameDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault();
                  void renameSelectedFloorPlan();
                }
              }}
              disabled={renamingPlan}
              autoFocus
            />
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              variant="outline"
              onClick={() => {
                if (renamingPlan) return;
                setRenameDialogOpen(false);
                setRenameDraft('');
              }}
              disabled={renamingPlan}
            >
              Cancel
            </Button>
            <Button onClick={() => void renameSelectedFloorPlan()} disabled={renamingPlan}>
              {renamingPlan ? 'Renaming...' : 'Save Name'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {transactionOpen && (
        <TransactionForm
          id={null}
          lockContext
          initialValues={transactionInitialValues}
          onClose={() => setTransactionOpen(false)}
          onSaved={async () => {
            setTransactionOpen(false);
            await loadPlanDetails(selectedPlanId);
            if (selectedSeatId && selectedSeatId > 0) {
              const detailsResponse = await api.get(`/floor-seats/${selectedSeatId}/materials`);
              setSeatDetails(detailsResponse.data as SeatMaterialsResponse);
            }
          }}
        />
      )}
    </div>
  );
}
