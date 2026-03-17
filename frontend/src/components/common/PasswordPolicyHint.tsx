import { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import api from '../../services/api';

interface PasswordPolicy {
    min_length: number;
    min_lowercase: number;
    min_uppercase: number;
    min_numbers: number;
    min_symbols: number;
}

interface PasswordPolicyHintProps {
    password?: string;
    compact?: boolean;
}

export default function PasswordPolicyHint({ password = '', compact = false }: PasswordPolicyHintProps) {
    const [policy, setPolicy] = useState<PasswordPolicy | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const loadPolicy = async () => {
            try {
                const res = await api.get('/auth/password-policy');
                setPolicy(res.data);
            } catch {
                setPolicy(null);
            } finally {
                setLoading(false);
            }
        };
        loadPolicy();
    }, []);

    if (loading || !policy) {
        return null;
    }

    const checks = {
        length: (password || '').length >= policy.min_length,
        uppercase: (password.match(/[A-Z]/g) || []).length >= policy.min_uppercase,
        lowercase: (password.match(/[a-z]/g) || []).length >= policy.min_lowercase,
        numbers: (password.match(/\d/g) || []).length >= policy.min_numbers,
        symbols: (password.match(/[^A-Za-z0-9]/g) || []).length >= policy.min_symbols,
    };

    const requirements = [
        { label: `${policy.min_length}+ characters`, met: checks.length },
        { label: `${policy.min_uppercase}+ uppercase`, met: checks.uppercase },
        { label: `${policy.min_lowercase}+ lowercase`, met: checks.lowercase },
        { label: `${policy.min_numbers}+ number(s)`, met: checks.numbers },
        { label: `${policy.min_symbols}+ symbol(s)`, met: checks.symbols },
    ];

    if (compact) {
        return (
            <div className="mt-2 space-y-1">
                {requirements.map((req) => (
                    <div key={req.label} className="flex items-center gap-2 text-xs">
                        {req.met ? (
                            <CheckCircle2 className="size-3.5 text-success-500 shrink-0" />
                        ) : (
                            <AlertCircle className="size-3.5 text-muted-foreground/50 shrink-0" />
                        )}
                        <span className={req.met ? 'text-success-600 dark:text-success-400 font-medium' : 'text-muted-foreground'}>
                            {req.label}
                        </span>
                    </div>
                ))}
            </div>
        );
    }

    return (
        <div className="mt-2 p-3 rounded-lg bg-info-50 dark:bg-info-500/10 border border-info-200 dark:border-info-500/30">
            <p className="text-xs font-semibold text-info-900 dark:text-info-200 mb-2">Password Requirements</p>
            <div className="space-y-1">
                {requirements.map((req) => (
                    <div key={req.label} className="flex items-center gap-2 text-xs">
                        {req.met ? (
                            <CheckCircle2 className="size-3 text-success-500 shrink-0" />
                        ) : (
                            <AlertCircle className="size-3 text-info-500/60 shrink-0" />
                        )}
                        <span className={req.met ? 'text-success-600 dark:text-success-400 font-medium' : 'text-info-900 dark:text-info-200'}>
                            {req.label}
                        </span>
                    </div>
                ))}
            </div>
        </div>
    );
}
