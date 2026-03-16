import { useEffect, useState } from 'react';
import {
    Settings as SettingsIcon, ShieldCheck, Sparkles,
    Info, KeyRound, Clock,
    Globe, Database,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { useSnackbar } from 'notistack';
import { useThemeContext } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';
import PageHeader from '../../components/common/PageHeader';

const THEMES = [
    { id: 'default', name: 'Default', color: '#1976d2', desc: 'Classic blue' },
    { id: 'slate', name: 'Slate', color: '#475569', desc: 'Professional grey' },
    { id: 'ocean', name: 'Ocean', color: '#0369a1', desc: 'Deep teal' },
    { id: 'warm', name: 'Warm', color: '#d97706', desc: 'Amber accent' },
];

export default function Settings() {
    const { palette, setPalette, mode } = useThemeContext();
    const { user } = useAuth();
    const { enqueueSnackbar } = useSnackbar();
    const isAdmin = user?.role === 'admin';

    const [policyLoading, setPolicyLoading] = useState(true);
    const [policySaving, setPolicySaving] = useState(false);
    const [policyEdit, setPolicyEdit] = useState(false);
    const [policy, setPolicy] = useState({
        min_length: 8,
        min_lowercase: 1,
        min_uppercase: 1,
        min_numbers: 1,
        min_symbols: 1,
    });
    const [policyForm, setPolicyForm] = useState(policy);

    useEffect(() => {
        const loadPolicy = async () => {
            try {
                const res = await api.get('/auth/password-policy');
                const data = res.data;
                const normalized = {
                    min_length: Number(data.min_length ?? 8),
                    min_lowercase: Number(data.min_lowercase ?? 1),
                    min_uppercase: Number(data.min_uppercase ?? 1),
                    min_numbers: Number(data.min_numbers ?? 1),
                    min_symbols: Number(data.min_symbols ?? 1),
                };
                setPolicy(normalized);
                setPolicyForm(normalized);
            } catch {
                enqueueSnackbar('Failed to load password policy', { variant: 'error' });
            } finally {
                setPolicyLoading(false);
            }
        };
        loadPolicy();
    }, [enqueueSnackbar]);

    const setPolicyField = (field: keyof typeof policyForm) => (value: string) => {
        const next = Number.parseInt(value, 10);
        setPolicyForm((prev) => ({ ...prev, [field]: Number.isNaN(next) ? 0 : next }));
    };

    const handleSavePolicy = async () => {
        setPolicySaving(true);
        try {
            const res = await api.put('/auth/password-policy', policyForm);
            setPolicy(res.data.policy);
            setPolicyForm(res.data.policy);
            setPolicyEdit(false);
            enqueueSnackbar('Password policy updated', { variant: 'success' });
        } catch (err: unknown) {
            const e = err as { response?: { data?: { error?: string; details?: Array<{ message: string }> } } };
            const details = e.response?.data?.details;
            const msg = Array.isArray(details) && details.length > 0
                ? details.map((d) => d.message).join(' | ')
                : (e.response?.data?.error || 'Failed to update password policy');
            enqueueSnackbar(msg, { variant: 'error' });
        } finally {
            setPolicySaving(false);
        }
    };

    return (
        <div>
            <PageHeader title="Settings" subtitle="System configuration and administration" />

            <Tabs defaultValue="general" className="w-full">
                <TabsList className="mb-6">
                    <TabsTrigger value="general" className="gap-2">
                        <SettingsIcon className="size-4" />
                        General
                    </TabsTrigger>
                    <TabsTrigger value="security" className="gap-2">
                        <ShieldCheck className="size-4" />
                        Security
                    </TabsTrigger>
                    <TabsTrigger value="preferences" className="gap-2">
                        <Sparkles className="size-4" />
                        Preferences
                    </TabsTrigger>
                </TabsList>

                {/* ── General Tab ── */}
                <TabsContent value="general">
                    <div className="max-w-2xl space-y-6">
                        {/* System Info */}
                        <Card>
                            <CardHeader>
                                <CardTitle className="text-base flex items-center gap-2">
                                    <Info className="size-[18px] text-primary-500" />
                                    System Information
                                </CardTitle>
                                <p className="text-xs text-muted-foreground">Overview of the current system deployment.</p>
                            </CardHeader>
                            <CardContent>
                                <div className="space-y-3">
                                    {[
                                        { label: 'Application', value: 'Material Management System' },
                                        { label: 'Version', value: 'v1.0.0' },
                                        { label: 'Environment', value: 'Production' },
                                        { label: 'Database', value: 'PostgreSQL (via Prisma ORM)' },
                                        { label: 'Backend', value: 'Node.js / Express' },
                                        { label: 'Frontend', value: 'React 18 + TypeScript' },
                                    ].map(row => (
                                        <div key={row.label} className="flex items-center justify-between py-2.5 border-b border-border/60 last:border-0">
                                            <span className="text-sm text-muted-foreground">{row.label}</span>
                                            <span className="text-sm font-medium">{row.value}</span>
                                        </div>
                                    ))}
                                </div>
                            </CardContent>
                        </Card>

                        {/* System Configuration */}
                        <Card>
                            <CardHeader>
                                <CardTitle className="text-base flex items-center gap-2">
                                    <Globe className="size-[18px] text-primary-500" />
                                    System Configuration
                                </CardTitle>
                                <p className="text-xs text-muted-foreground">Core operational settings for the system.</p>
                            </CardHeader>
                            <CardContent>
                                <div className="space-y-4">
                                    <div>
                                        <Label className="mb-1.5">Application Name</Label>
                                        <Input
                                            readOnly
                                            value="Material Management System"
                                            className="cursor-default"
                                        />
                                        <p className="text-xs text-muted-foreground mt-1">Displayed across the interface and reports.</p>
                                    </div>
                                    <div>
                                        <Label className="mb-1.5">Default Currency</Label>
                                        <Input
                                            readOnly
                                            value="Philippine Peso (₱ PHP)"
                                            className="cursor-default"
                                        />
                                    </div>
                                    <div>
                                        <Label className="mb-1.5">Low Stock Alert Threshold</Label>
                                        <Input
                                            readOnly
                                            value="Configured per material (see Materials page)"
                                            className="cursor-default"
                                        />
                                    </div>
                                </div>
                                <Separator className="my-5" />
                                <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                                    <Database className="size-[13px]" />
                                    Configuration changes require a backend environment update. Contact your system administrator.
                                </p>
                            </CardContent>
                        </Card>
                    </div>
                </TabsContent>

                {/* ── Security Tab ── */}
                <TabsContent value="security">
                    <div className="max-w-2xl space-y-6">
                        {/* Password Policy */}
                        <Card>
                            <CardHeader>
                                <div className="flex items-center justify-between gap-3">
                                    <CardTitle className="text-base flex items-center gap-2">
                                        <KeyRound className="size-[18px] text-primary-500" />
                                        Password Policy
                                    </CardTitle>
                                    {isAdmin && (
                                        <div className="flex items-center gap-2">
                                            {policyEdit && (
                                                <Button
                                                    variant="outline"
                                                    size="sm"
                                                    onClick={() => {
                                                        setPolicyForm(policy);
                                                        setPolicyEdit(false);
                                                    }}
                                                >
                                                    Cancel
                                                </Button>
                                            )}
                                            <Button
                                                size="sm"
                                                onClick={() => {
                                                    if (policyEdit) {
                                                        handleSavePolicy();
                                                    } else {
                                                        setPolicyEdit(true);
                                                    }
                                                }}
                                                disabled={policySaving || policyLoading}
                                            >
                                                {policyEdit ? 'Save Policy' : 'Edit Policy'}
                                            </Button>
                                        </div>
                                    )}
                                </div>
                                <p className="text-xs text-muted-foreground">
                                    Enforced password requirements for all system users.
                                </p>
                            </CardHeader>
                            <CardContent>
                                {policyLoading ? (
                                    <p className="text-sm text-muted-foreground">Loading policy...</p>
                                ) : (
                                    <div className="space-y-3">
                                        {[
                                            {
                                                key: 'min_length' as const,
                                                rule: 'Minimum length',
                                                value: `${policy.min_length} characters`,
                                                min: 6,
                                                max: 128,
                                            },
                                            {
                                                key: 'min_uppercase' as const,
                                                rule: 'Uppercase letter',
                                                value: `At least ${policy.min_uppercase} required`,
                                                min: 0,
                                                max: 32,
                                            },
                                            {
                                                key: 'min_lowercase' as const,
                                                rule: 'Lowercase letter',
                                                value: `At least ${policy.min_lowercase} required`,
                                                min: 0,
                                                max: 32,
                                            },
                                            {
                                                key: 'min_numbers' as const,
                                                rule: 'Number',
                                                value: `At least ${policy.min_numbers} required`,
                                                min: 0,
                                                max: 32,
                                            },
                                            {
                                                key: 'min_symbols' as const,
                                                rule: 'Special character',
                                                value: `At least ${policy.min_symbols} required`,
                                                min: 0,
                                                max: 32,
                                            },
                                        ].map((item) => (
                                            <div key={item.rule} className="flex items-center justify-between py-2.5 border-b border-border/60 last:border-0 gap-4">
                                                <div>
                                                    <p className="text-sm font-medium">{item.rule}</p>
                                                    <p className="text-xs text-muted-foreground">
                                                        {policyEdit && isAdmin ? 'Set required count' : item.value}
                                                    </p>
                                                </div>
                                                {policyEdit && isAdmin ? (
                                                    <Input
                                                        type="number"
                                                        min={item.min}
                                                        max={item.max}
                                                        value={policyForm[item.key]}
                                                        onChange={(e) => setPolicyField(item.key)(e.target.value)}
                                                        className="w-24"
                                                    />
                                                ) : (
                                                    <Badge variant="success">enforced</Badge>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </CardContent>
                        </Card>

                        {/* Session Policy */}
                        <Card>
                            <CardHeader>
                                <CardTitle className="text-base flex items-center gap-2">
                                    <Clock className="size-[18px] text-primary-500" />
                                    Session Policy
                                </CardTitle>
                                <p className="text-xs text-muted-foreground">
                                    Authentication token and session configuration.
                                </p>
                            </CardHeader>
                            <CardContent>
                                <div className="space-y-3">
                                    {[
                                        { label: 'Token Type', value: 'JWT (JSON Web Token)' },
                                        { label: 'Token Expiry', value: '24 hours (configurable via JWT_EXPIRES_IN)' },
                                        { label: 'Storage', value: 'localStorage (mms_token)' },
                                        { label: 'Auth Method', value: 'Bearer token in Authorization header' },
                                    ].map(item => (
                                        <div key={item.label} className="flex items-start justify-between py-2.5 border-b border-border/60 last:border-0 gap-4">
                                            <span className="text-sm text-muted-foreground shrink-0">{item.label}</span>
                                            <span className="text-sm font-medium text-right">{item.value}</span>
                                        </div>
                                    ))}
                                </div>
                                <Separator className="my-5" />
                                <p className="text-xs text-muted-foreground flex items-start gap-1.5">
                                    <ShieldCheck className="size-[13px] mt-0.5 shrink-0" />
                                    Session duration is configured via the <code className="px-1 py-0.5 rounded bg-surface-alt font-mono text-[11px]">JWT_EXPIRES_IN</code> environment variable on the backend.
                                </p>
                            </CardContent>
                        </Card>

                        {/* Access Control */}
                        <Card>
                            <CardHeader>
                                <CardTitle className="text-base flex items-center gap-2">
                                    <ShieldCheck className="size-[18px] text-primary-500" />
                                    Role-Based Access Control
                                </CardTitle>
                                <p className="text-xs text-muted-foreground">
                                    Permissions matrix for each system role.
                                </p>
                            </CardHeader>
                            <CardContent>
                                <div className="overflow-x-auto">
                                    <table className="w-full text-sm">
                                        <thead>
                                            <tr className="border-b border-border">
                                                <th className="text-left py-2 pr-4 font-semibold">Module</th>
                                                <th className="text-center py-2 px-3 font-semibold">
                                                    <Badge variant="destructive">admin</Badge>
                                                </th>
                                                <th className="text-center py-2 px-3 font-semibold">
                                                    <Badge variant="warning">manager</Badge>
                                                </th>
                                                <th className="text-center py-2 px-3 font-semibold">
                                                    <Badge variant="default">staff</Badge>
                                                </th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {[
                                                { module: 'Dashboard', admin: true, manager: true, staff: true },
                                                { module: 'Materials', admin: true, manager: true, staff: true },
                                                { module: 'Transactions', admin: true, manager: true, staff: true },
                                                { module: 'Purchase Orders', admin: true, manager: true, staff: true },
                                                { module: 'Warehouses', admin: true, manager: true, staff: false },
                                                { module: 'Departments', admin: true, manager: true, staff: false },
                                                { module: 'Users', admin: true, manager: true, staff: false },
                                                { module: 'Audit Log', admin: true, manager: false, staff: false },
                                                { module: 'Settings', admin: true, manager: false, staff: false },
                                            ].map(row => (
                                                <tr key={row.module} className="border-b border-border/60 last:border-0">
                                                    <td className="py-2.5 pr-4 text-sm">{row.module}</td>
                                                    {(['admin', 'manager', 'staff'] as const).map(role => (
                                                        <td key={role} className="py-2.5 px-3 text-center">
                                                            {row[role]
                                                                ? <span className="text-success-500 font-bold text-base leading-none">✓</span>
                                                                : <span className="text-muted-foreground/40 text-base leading-none">—</span>
                                                            }
                                                        </td>
                                                    ))}
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </CardContent>
                        </Card>
                    </div>
                </TabsContent>

                {/* ── Preferences Tab ── */}
                <TabsContent value="preferences">
                    <div className="max-w-2xl space-y-6">
                        {/* Color Theme */}
                        <Card>
                            <CardHeader>
                                <CardTitle className="text-base flex items-center gap-2">
                                    <Sparkles className="size-[18px] text-primary-500" />
                                    Color Theme
                                </CardTitle>
                                <p className="text-xs text-muted-foreground">
                                    Choose the accent color for the interface. Changes apply immediately and are saved to your browser.
                                </p>
                            </CardHeader>
                            <CardContent>
                                <div className="grid grid-cols-2 gap-3">
                                    {THEMES.map(theme => (
                                        <Button
                                            key={theme.id}
                                            variant="outline"
                                            onClick={() => setPalette(theme.id as any)}
                                            className={cn(
                                                'h-auto p-4 rounded-xl border-2 transition-all text-left flex flex-col items-start justify-start',
                                                palette === theme.id
                                                    ? 'border-primary-500 bg-primary-50 dark:bg-primary-500/10'
                                                    : 'border-border hover:border-primary-300 hover:bg-surface-alt'
                                            )}
                                        >
                                            <div className="flex items-center gap-3 mb-2 w-full">
                                                <div
                                                    className="w-6 h-6 rounded-full border-2 border-white shadow"
                                                    style={{ backgroundColor: theme.color }}
                                                />
                                                <span className="text-sm font-semibold">{theme.name}</span>
                                                {palette === theme.id && (
                                                    <Badge variant="default" className="ml-auto">Active</Badge>
                                                )}
                                            </div>
                                            <p className="text-xs text-muted-foreground">{theme.desc}</p>
                                        </Button>
                                    ))}
                                </div>
                            </CardContent>
                        </Card>

                        {/* Display Mode */}
                        <Card>
                            <CardHeader>
                                <CardTitle className="text-base">Display Mode</CardTitle>
                                <p className="text-xs text-muted-foreground">
                                    Toggle between light and dark mode using the sun/moon button in the top navigation bar.
                                </p>
                            </CardHeader>
                            <CardContent>
                                <div className={cn(
                                    'flex items-center gap-3 px-4 py-3 rounded-lg border',
                                    mode === 'dark'
                                        ? 'border-primary-300 bg-primary-50 dark:border-primary-500/40 dark:bg-primary-500/10'
                                        : 'border-border bg-surface-alt'
                                )}>
                                    <span className="text-lg">{mode === 'dark' ? '🌙' : '☀️'}</span>
                                    <div>
                                        <p className="text-sm font-medium capitalize">{mode} Mode</p>
                                        <p className="text-xs text-muted-foreground">Currently active display mode</p>
                                    </div>
                                </div>
                            </CardContent>
                        </Card>
                    </div>
                </TabsContent>
            </Tabs>
        </div>
    );
}
