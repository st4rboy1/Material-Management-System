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
import { useThemeContext } from '../../context/ThemeContext';
import PageHeader from '../../components/common/PageHeader';

const THEMES = [
    { id: 'default', name: 'Default', color: '#1976d2', desc: 'Classic blue' },
    { id: 'slate', name: 'Slate', color: '#475569', desc: 'Professional grey' },
    { id: 'ocean', name: 'Ocean', color: '#0369a1', desc: 'Deep teal' },
    { id: 'warm', name: 'Warm', color: '#d97706', desc: 'Amber accent' },
];

export default function Settings() {
    const { palette, setPalette, mode } = useThemeContext();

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
                                <CardTitle className="text-base flex items-center gap-2">
                                    <KeyRound className="size-[18px] text-primary-500" />
                                    Password Policy
                                </CardTitle>
                                <p className="text-xs text-muted-foreground">
                                    Enforced password requirements for all system users.
                                </p>
                            </CardHeader>
                            <CardContent>
                                <div className="space-y-3">
                                    {[
                                        { rule: 'Minimum length', value: '8 characters', status: 'enforced' },
                                        { rule: 'Uppercase letter', value: 'At least 1 required', status: 'enforced' },
                                        { rule: 'Lowercase letter', value: 'At least 1 required', status: 'enforced' },
                                        { rule: 'Number', value: 'At least 1 required', status: 'enforced' },
                                        { rule: 'Special character', value: 'At least 1 required', status: 'enforced' },
                                    ].map(item => (
                                        <div key={item.rule} className="flex items-center justify-between py-2.5 border-b border-border/60 last:border-0">
                                            <div>
                                                <p className="text-sm font-medium">{item.rule}</p>
                                                <p className="text-xs text-muted-foreground">{item.value}</p>
                                            </div>
                                            <Badge variant="success">{item.status}</Badge>
                                        </div>
                                    ))}
                                </div>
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
