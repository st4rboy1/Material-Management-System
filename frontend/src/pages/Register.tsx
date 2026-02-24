import React, { useState } from 'react';
import { useNavigate, Link as RouterLink } from 'react-router-dom';
import {
  Box, Card, CardContent, TextField, Button, Typography, Link, Alert, Container
} from '@mui/material';
import { useAuth } from '../context/AuthContext';

export default function Register() {
  const [form, setForm] = useState({
    username: '', email: '', password: '', first_name: '', last_name: ''
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { register } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await register(form);
      navigate('/');
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { error?: string; details?: { message: string }[] } } };
      setError(
        axiosErr.response?.data?.error ||
        axiosErr.response?.data?.details?.[0]?.message ||
        'Registration failed'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (field: string) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm({ ...form, [field]: e.target.value });

  return (
    <Container maxWidth="sm">
      <Box display="flex" flexDirection="column" justifyContent="center" minHeight="100vh">
        <Card elevation={4}>
          <CardContent sx={{ p: 4 }}>
            <Typography variant="h5" fontWeight={700} textAlign="center" mb={1}>Create Account</Typography>
            <Typography variant="body2" color="text.secondary" textAlign="center" mb={3}>
              Join the Material Management System
            </Typography>

            {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

            <Box component="form" onSubmit={handleSubmit}>
              <Box display="flex" gap={2}>
                <TextField fullWidth label="First Name" margin="normal" required
                  value={form.first_name} onChange={handleChange('first_name')} />
                <TextField fullWidth label="Last Name" margin="normal" required
                  value={form.last_name} onChange={handleChange('last_name')} />
              </Box>
              <TextField fullWidth label="Username" margin="normal" required
                value={form.username} onChange={handleChange('username')} />
              <TextField fullWidth label="Email" type="email" margin="normal" required
                value={form.email} onChange={handleChange('email')} />
              <TextField fullWidth label="Password" type="password" margin="normal" required
                value={form.password} onChange={handleChange('password')}
                helperText="Min 8 chars with uppercase, lowercase, number, and symbol" />
              <Button type="submit" fullWidth variant="contained" size="large" sx={{ mt: 3, mb: 2 }} disabled={loading}>
                {loading ? 'Creating account...' : 'Register'}
              </Button>
              <Typography textAlign="center" variant="body2">
                Already have an account? <Link component={RouterLink} to="/login">Sign In</Link>
              </Typography>
            </Box>
          </CardContent>
        </Card>
      </Box>
    </Container>
  );
}
