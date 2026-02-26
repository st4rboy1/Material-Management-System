import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useSnackbar } from 'notistack';
import { HiOutlineArrowLeft, HiOutlinePencil, HiOutlineExclamation } from 'react-icons/hi';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import PageHeader from '../../components/common/PageHeader';
import clsx from 'clsx';

interface Material {
    id: number; name: string; description?: string; sku: string; barcode?: string;
    category_name?: string; supplier_name?: string; warehouse_name?: string;
    quantity: number; unit: string; unit_price: string;
    minimum_stock: number; maximum_stock?: number; reorder_point?: number;
    warehouse_location?: string; is_active: boolean; is_low_stock: boolean;
    created_at: string; updated_at: string;
}

function DetailRow({ label, value }: { label: string; value?: string | number | null }) {
    return (
        <div className="flex flex-col gap-0.5">
            <span className="text-xs text-text-secondary uppercase tracking-wide font-medium">{label}</span>
            <span className="text-sm text-text-primary">{value ?? <span className="text-text-secondary italic">—</span>}</span>
        </div>
    );
}

export default function MaterialDetail() {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const { hasRole } = useAuth();
    const { enqueueSnackbar } = useSnackbar();
    const [material, setMaterial] = useState<Material | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        api.get(`/materials/${id}`)
            .then(res => setMaterial(res.data))
            .catch(() => enqueueSnackbar('Failed to load material', { variant: 'error' }))
            .finally(() => setLoading(false));
    }, [id, enqueueSnackbar]);

    if (loading) return (
        <div className="flex items-center justify-center h-64">
            <div className="w-8 h-8 border-4 border-primary-200 border-t-primary-500 rounded-full animate-spin" />
        </div>
    );

    if (!material) return (
        <div className="text-center py-16 text-text-secondary">Material not found.</div>
    );

    return (
        <div>
            <PageHeader
                title={material.name}
                subtitle={`SKU: ${material.sku}`}
                action={
                    <div className="flex gap-2">
                        {hasRole('admin', 'manager') && (
                            <button onClick={() => navigate(`/materials/${id}/edit`)}
                                className="inline-flex items-center gap-1.5 px-3 py-2 text-sm rounded-lg border border-border hover:bg-surface-alt">
                                <HiOutlinePencil size={16} /> Edit
                            </button>
                        )}
                        <button onClick={() => navigate('/materials')}
                            className="inline-flex items-center gap-1.5 px-3 py-2 text-sm rounded-lg border border-border hover:bg-surface-alt">
                            <HiOutlineArrowLeft size={16} /> Back
                        </button>
                    </div>
                }
            />

            {material.is_low_stock && (
                <div className="mb-4 flex items-center gap-2 px-4 py-3 rounded-lg bg-warning-100 text-warning-700 dark:bg-warning-500/20 dark:text-warning-400 text-sm font-medium">
                    <HiOutlineExclamation size={18} />
                    Low stock — current quantity ({material.quantity} {material.unit}) is at or below minimum ({material.minimum_stock} {material.unit})
                </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                {/* Main Info */}
                <div className="lg:col-span-2 bg-surface rounded-xl border border-border p-6 space-y-6">
                    <div>
                        <h3 className="text-base font-semibold mb-4">Material Information</h3>
                        <div className="grid grid-cols-2 gap-4">
                            <DetailRow label="Name" value={material.name} />
                            <DetailRow label="SKU" value={material.sku} />
                            <DetailRow label="Barcode" value={material.barcode} />
                            <DetailRow label="Unit" value={material.unit} />
                            <DetailRow label="Category" value={material.category_name} />
                            <DetailRow label="Supplier" value={material.supplier_name} />
                            <DetailRow label="Warehouse" value={material.warehouse_name} />
                            <DetailRow label="Location" value={material.warehouse_location} />
                        </div>
                        {material.description && (
                            <div className="mt-4">
                                <span className="text-xs text-text-secondary uppercase tracking-wide font-medium block mb-1">Description</span>
                                <p className="text-sm text-text-primary leading-relaxed">{material.description}</p>
                            </div>
                        )}
                    </div>

                    <div className="border-t border-border pt-4">
                        <h3 className="text-base font-semibold mb-4">Stock Details</h3>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                            <DetailRow label="Current Stock" value={`${material.quantity} ${material.unit}`} />
                            <DetailRow label="Min Stock" value={`${material.minimum_stock} ${material.unit}`} />
                            <DetailRow label="Max Stock" value={material.maximum_stock != null ? `${material.maximum_stock} ${material.unit}` : null} />
                            <DetailRow label="Reorder Point" value={material.reorder_point != null ? `${material.reorder_point} ${material.unit}` : null} />
                        </div>
                    </div>
                </div>

                {/* Summary Card */}
                <div className="space-y-4">
                    <div className="bg-surface rounded-xl border border-border p-6 space-y-4">
                        <h3 className="text-base font-semibold">Summary</h3>
                        <div className="space-y-3">
                            <div className="flex justify-between items-center">
                                <span className="text-sm text-text-secondary">Unit Price</span>
                                <span className="text-lg font-bold text-primary-500">₱{parseFloat(material.unit_price).toFixed(2)}</span>
                            </div>
                            <div className="flex justify-between items-center">
                                <span className="text-sm text-text-secondary">Total Value</span>
                                <span className="text-base font-semibold">₱{(parseFloat(material.unit_price) * material.quantity).toFixed(2)}</span>
                            </div>
                            <div className="flex justify-between items-center">
                                <span className="text-sm text-text-secondary">Status</span>
                                <span className={clsx('px-2 py-0.5 rounded-full text-xs font-semibold',
                                    material.is_active
                                        ? 'bg-success-100 text-success-700 dark:bg-success-500/20 dark:text-success-400'
                                        : 'bg-gray-100 text-gray-500 dark:bg-gray-700 dark:text-gray-400')}>
                                    {material.is_active ? 'Active' : 'Inactive'}
                                </span>
                            </div>
                            <div className="flex justify-between items-center">
                                <span className="text-sm text-text-secondary">Stock Level</span>
                                <span className={clsx('px-2 py-0.5 rounded-full text-xs font-semibold',
                                    material.is_low_stock
                                        ? 'bg-warning-100 text-warning-700 dark:bg-warning-500/20 dark:text-warning-400'
                                        : 'bg-success-100 text-success-700 dark:bg-success-500/20 dark:text-success-400')}>
                                    {material.is_low_stock ? 'Low Stock' : 'Normal'}
                                </span>
                            </div>
                        </div>
                    </div>

                    <div className="bg-surface rounded-xl border border-border p-6 space-y-3">
                        <h3 className="text-base font-semibold">Dates</h3>
                        <DetailRow label="Created" value={new Date(material.created_at).toLocaleString()} />
                        <DetailRow label="Last Updated" value={new Date(material.updated_at).toLocaleString()} />
                    </div>
                </div>
            </div>
        </div>
    );
}
