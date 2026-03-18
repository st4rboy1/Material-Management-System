import { useEffect, useState } from 'react';
import api from '../services/api';

export interface PasswordPolicy {
  min_length: number;
  min_lowercase: number;
  min_uppercase: number;
  min_numbers: number;
  min_symbols: number;
}

const DEFAULT_PASSWORD_POLICY: PasswordPolicy = {
  min_length: 8,
  min_lowercase: 1,
  min_uppercase: 1,
  min_numbers: 1,
  min_symbols: 1,
};

export function usePasswordPolicy() {
  const [policy, setPolicy] = useState<PasswordPolicy>(DEFAULT_PASSWORD_POLICY);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;

    const loadPolicy = async () => {
      try {
        const res = await api.get('/auth/password-policy');
        if (!mounted) return;

        setPolicy({
          min_length: Number(res.data?.min_length ?? DEFAULT_PASSWORD_POLICY.min_length),
          min_lowercase: Number(res.data?.min_lowercase ?? DEFAULT_PASSWORD_POLICY.min_lowercase),
          min_uppercase: Number(res.data?.min_uppercase ?? DEFAULT_PASSWORD_POLICY.min_uppercase),
          min_numbers: Number(res.data?.min_numbers ?? DEFAULT_PASSWORD_POLICY.min_numbers),
          min_symbols: Number(res.data?.min_symbols ?? DEFAULT_PASSWORD_POLICY.min_symbols),
        });
      } catch {
        if (mounted) {
          setPolicy(DEFAULT_PASSWORD_POLICY);
        }
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    };

    loadPolicy();

    return () => {
      mounted = false;
    };
  }, []);

  return { policy, loading };
}

export { DEFAULT_PASSWORD_POLICY };
