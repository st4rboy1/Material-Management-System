import React, { useState } from 'react';
import clsx from 'clsx';
import {
    HiOutlineCog, HiOutlineShieldCheck, HiOutlineSparkles,
    HiOutlineInformationCircle, HiOutlineKey, HiOutlineClock,
    HiOutlineGlobe, HiOutlineDatabase,
} from 'react-icons/hi';
import { useThemeContext } from '../../context/ThemeContext';
import PageHeader from '../../components/common/PageHeader';

type Tab = 'general' | 'security' | 'preferences';

const THEMES = [
    { id: 'default', name: 'Default', color: '#1976d2', desc: 'Classic blue' },
    { id: 'slate', name: 'Slate', color: '#475569', desc: 'Professional grey' },
    { id: 'ocean', name: 'Ocean', color: '#0369a1', desc: 'Deep teal' },
    { id: 'warm', name: 'Warm', color: '#d97706', desc: 'Amber accent' },
];

export default function Settings() {
    const { palette, setPalette, mode } = useThemeContext();
    const [activeTab, setActiveTab] = useState<Tab>('general');

    const tabs: { id: Tab; label: string; icon: React.ReactNode }[] = [
        { id: 'general', label: 'General', icon: <HiOutlineCog size={16} /> },
        { id: 'security', label: 'Security', icon: <HiOutlineShieldCheck size={16} /> },
        { id: 'preferences', label: 'Preferences', icon: <HiOutlineSparkles size={16} /> },
    ];

    return (
        <div>
            <PageHeader title="Settings" subtitle="System configuration and administration" />

            {/* Tab bar */}
            <div className="flex gap-1 mb-6 border-b border-border">
                {tabs.map(t => (
                    <button
                        key={t.id}
                        onClick={() => setActiveTab(t.id)}
                        className={clsx(
                            'inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors',
                            activeTab === t.id
                                ? 'border-primary-500 text-primary-600 dark:text-primary-400'
                                : 'border-transparent text-text-secondary hover:text-text-primary'
                        )}
                    >
                        {t.icon}
                        {t.label}
                    </button>
                ))}
            </div>

            {/* ── General Tab ── */}
            {activeTab === 'general' && (
                <div className="max-w-2xl space-y-6">
                    {/* System Info */}
                    <div className="bg-surface rounded-xl border border-border p-6">
                        <h2 className="text-base font-semibold mb-1 flex items-center gap-2">
                            <HiOutlineInformationCircle size={18} className="text-primary-500" />
                            System Information
                        </h2>
                        <p className="text-xs text-text-secondary mb-5">Overview of the current system deployment.</p>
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
                                    <span className="text-sm text-text-secondary">{row.label}</span>
                                    <span className="text-sm font-medium">{row.value}</span>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* System Configuration */}
                    <div className="bg-surface rounded-xl border border-border p-6">
                        <h2 className="text-base font-semibold mb-1 flex items-center gap-2">
                            <HiOutlineGlobe size={18} className="text-primary-500" />
                            System Configuration
                        </h2>
                        <p className="text-xs text-text-secondary mb-5">Core operational settings for the system.</p>
                        <div className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-text-primary mb-1.5">Application Name</label>
                                <input
                                    readOnly
                                    value="Material Management System"
                                    className="w-full px-3 py-2.5 rounded-lg border border-border bg-surface-alt text-sm text-text-secondary cursor-default focus:outline-none"
                                />
                                <p className="text-xs text-text-secondary mt-1">Displayed across the interface and reports.</p>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-text-primary mb-1.5">Default Currency</label>
                                <input
                                    readOnly
                                    value="Philippine Peso (₱ PHP)"
                                    className="w-full px-3 py-2.5 rounded-lg border border-border bg-surface-alt text-sm text-text-secondary cursor-default focus:outline-none"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-text-primary mb-1.5">Low Stock Alert Threshold</label>
                                <input
                                    readOnly
                                    value="Configured per material (see Materials page)"
                                    className="w-full px-3 py-2.5 rounded-lg border border-border bg-surface-alt text-sm text-text-secondary cursor-default focus:outline-none"
                                />
                            </div>
                        </div>
                        <p className="text-xs text-text-secondary mt-5 pt-4 border-t border-border flex items-center gap-1.5">
                            <HiOutlineDatabase size={13} />
                            Configuration changes require a backend environment update. Contact your system administrator.
                        </p>
                    </div>
                </div>
            )}

            {/* ── Security Tab ── */}
            {activeTab === 'security' && (
                <div className="max-w-2xl space-y-6">
                    {/* Password Policy */}
                    <div className="bg-surface rounded-xl border border-border p-6">
                        <h2 className="text-base font-semibold mb-1 flex items-center gap-2">
                            <HiOutlineKey size={18} className="text-primary-500" />
                            Password Policy
                        </h2>
                        <p className="text-xs text-text-secondary mb-5">
                            Enforced password requirements for all system users.
                        </p>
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
                                        <p className="text-xs text-text-secondary">{item.value}</p>
                                    </div>
                                    <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-success-100 text-success-700 dark:bg-success-500/20 dark:text-success-400">
                                        {item.status}
                                    </span>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Session Policy */}
                    <div className="bg-surface rounded-xl border border-border p-6">
                        <h2 className="text-base font-semibold mb-1 flex items-center gap-2">
                            <HiOutlineClock size={18} className="text-primary-500" />
                            Session Policy
                        </h2>
                        <p className="text-xs text-text-secondary mb-5">
                            Authentication token and session configuration.
                        </p>
                        <div className="space-y-3">
                            {[
                                { label: 'Token Type', value: 'JWT (JSON Web Token)' },
                                { label: 'Token Expiry', value: '24 hours (configurable via JWT_EXPIRES_IN)' },
                                { label: 'Storage', value: 'localStorage (mms_token)' },
                                { label: 'Auth Method', value: 'Bearer token in Authorization header' },
                            ].map(item => (
                                <div key={item.label} className="flex items-start justify-between py-2.5 border-b border-border/60 last:border-0 gap-4">
                                    <span className="text-sm text-text-secondary shrink-0">{item.label}</span>
                                    <span className="text-sm font-medium text-right">{item.value}</span>
                                </div>
                            ))}
                        </div>
                        <p className="text-xs text-text-secondary mt-5 pt-4 border-t border-border flex items-start gap-1.5">
                            <HiOutlineShieldCheck size={13} className="mt-0.5 shrink-0" />
                            Session duration is configured via the <code className="px-1 py-0.5 rounded bg-surface-alt font-mono text-[11px]">JWT_EXPIRES_IN</code> environment variable on the backend.
                        </p>
                    </div>

                    {/* Access Control */}
                    <div className="bg-surface rounded-xl border border-border p-6">
                        <h2 className="text-base font-semibold mb-1 flex items-center gap-2">
                            <HiOutlineShieldCheck size={18} className="text-primary-500" />
                            Role-Based Access Control
                        </h2>
                        <p className="text-xs text-text-secondary mb-5">
                            Permissions matrix for each system role.
                        </p>
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead>
                                    <tr className="border-b border-border">
                                        <th className="text-left py-2 pr-4 font-semibold text-text-primary">Module</th>
                                        <th className="text-center py-2 px-3 font-semibold">
                                            <span className="px-2 py-0.5 rounded-full text-xs bg-error-100 text-error-700 dark:bg-error-500/20 dark:text-error-400">admin</span>
                                        </th>
                                        <th className="text-center py-2 px-3 font-semibold">
                                            <span className="px-2 py-0.5 rounded-full text-xs bg-warning-100 text-warning-700 dark:bg-warning-500/20 dark:text-warning-400">manager</span>
                                        </th>
                                        <th className="text-center py-2 px-3 font-semibold">
                                            <span className="px-2 py-0.5 rounded-full text-xs bg-primary-100 text-primary-700 dark:bg-primary-500/20 dark:text-primary-400">staff</span>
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
                                                        : <span className="text-text-secondary/40 text-base leading-none">—</span>
                                                    }
                                                </td>
                                            ))}
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            )}

            {/* ── Preferences Tab ── */}
            {activeTab === 'preferences' && (
                <div className="max-w-2xl space-y-6">
                    {/* Color Theme */}
                    <div className="bg-surface rounded-xl border border-border p-6">
                        <h2 className="text-base font-semibold mb-1 flex items-center gap-2">
                            <HiOutlineSparkles size={18} className="text-primary-500" />
                            Color Theme
                        </h2>
                        <p className="text-xs text-text-secondary mb-6">
                            Choose the accent color for the interface. Changes apply immediately and are saved to your browser.
                        </p>
                        <div className="grid grid-cols-2 gap-3">
                            {THEMES.map(theme => (
                                <button
                                    key={theme.id}
                                    onClick={() => setPalette(theme.id as any)}
                                    className={clsx(
                                        'p-4 rounded-xl border-2 transition-all text-left',
                                        palette === theme.id
                                            ? 'border-primary-500 bg-primary-50 dark:bg-primary-500/10'
                                            : 'border-border hover:border-primary-300 hover:bg-surface-alt'
                                    )}
                                >
                                    <div className="flex items-center gap-3 mb-2">
                                        <div
                                            className="w-6 h-6 rounded-full border-2 border-white shadow"
                                            style={{ backgroundColor: theme.color }}
                                        />
                                        <span className="text-sm font-semibold">{theme.name}</span>
                                        {palette === theme.id && (
                                            <span className="ml-auto text-xs px-2 py-0.5 rounded-full bg-primary-100 text-primary-700 dark:bg-primary-500/20 dark:text-primary-400 font-medium">Active</span>
                                        )}
                                    </div>
                                    <p className="text-xs text-text-secondary">{theme.desc}</p>
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Display Mode */}
                    <div className="bg-surface rounded-xl border border-border p-6">
                        <h2 className="text-base font-semibold mb-1">Display Mode</h2>
                        <p className="text-xs text-text-secondary mb-4">
                            Toggle between light and dark mode using the sun/moon button in the top navigation bar.
                        </p>
                        <div className={clsx(
                            'flex items-center gap-3 px-4 py-3 rounded-lg border',
                            mode === 'dark'
                                ? 'border-primary-300 bg-primary-50 dark:border-primary-500/40 dark:bg-primary-500/10'
                                : 'border-border bg-surface-alt'
                        )}>
                            <span className="text-lg">{mode === 'dark' ? '🌙' : '☀️'}</span>
                            <div>
                                <p className="text-sm font-medium capitalize">{mode} Mode</p>
                                <p className="text-xs text-text-secondary">Currently active display mode</p>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
