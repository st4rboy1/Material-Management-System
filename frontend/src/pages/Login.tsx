import React, { useState, FormEvent } from 'react';
import { useNavigate, Link as RouterLink } from 'react-router-dom';
import {
  Box, Card, CardContent, TextField, Button, Typography, Link, Alert,
  InputAdornment, IconButton, Container
} from '@mui/material';
import { Visibility, VisibilityOff, Inventory } from '@mui/icons-material';
import { useAuth } from '../context/AuthContext';

interface LoginForm {
  email: string;
  password: string;
}

export default function Login(): React.ReactElement {
  const [form, setForm] = useState<LoginForm>({ email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e: FormEvent<HTMLFormElement>): Promise<void> => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(form.email, form.password);
      navigate('/');
    } catch (err: unknown) {
      const error = err as any;
      setError(error?.response?.data?.error || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Container maxWidth="sm">
      <Box display="flex" flexDirection="column" justifyContent="center" minHeight="100vh">
        <Card elevation={4}>
          <CardContent sx={{ p: 4 }}>
            <Box display="flex" flexDirection="column" alignItems="center" mb={3}>
              <Box sx={{ p: 1.5, bgcolor: 'primary.main', borderRadius: 2, color: 'white', mb: 2 }}>
                <Inventory fontSize="large" />
              </Box>
              <Typography variant="h5" fontWeight={700}>Material Management System</Typography>
              <Typography variant="body2" color="text.secondary">Sign in to your account</Typography>
            </Box>

            {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

            <Box component="form" onSubmit={handleSubmit}>
              <TextField
                fullWidth label="Email" type="email" margin="normal"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                required autoFocus
              />
              <TextField
                fullWidth label="Password" margin="normal" required
                type={showPassword ? 'text' : 'password'}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                InputProps={{
                  endAdornment: (
                    <InputAdornment position="end">
                      <IconButton onClick={() => setShowPassword(!showPassword)} edge="end">
                        {showPassword ? <VisibilityOff /> : <Visibility />}
                      </IconButton>
                    </InputAdornment>
                  ),
                }}
              />
              <Button type="submit" fullWidth variant="contained" size="large" sx={{ mt: 3, mb: 2 }} disabled={loading}>
                {loading ? 'Signing in...' : 'Sign In'}
              </Button>
              <Typography textAlign="center" variant="body2">
                Don't have an account?{' '}
                <Link component={RouterLink} to="/register">Register</Link>
              </Typography>

              <Box mt={3} p={2} bgcolor="action.hover" borderRadius={1}>
                <Typography variant="caption" color="text.secondary" display="block" gutterBottom>
                  <strong>Test Accounts:</strong>
                </Typography>
                <Typography variant="caption" color="text.secondary" display="block">
                  Admin: admin@mms.com / Password123!
                </Typography>
                <Typography variant="caption" color="text.secondary" display="block">
                  Manager: manager@mms.com / Password123!
                </Typography>
                <Typography variant="caption" color="text.secondary" display="block">
                  Staff: staff1@mms.com / Password123!
                </Typography>
              </Box>
            </Box>
          </CardContent>
        </Card>
      </Box>
    </Container>
  );
}
