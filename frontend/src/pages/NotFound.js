import React from 'react';
import { Box, Typography, Button } from '@mui/material';
import { Home } from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';

export default function NotFound() {
  const navigate = useNavigate();

  return (
    <Box display="flex" flexDirection="column" alignItems="center" justifyContent="center" minHeight="60vh" textAlign="center">
      <Typography variant="h1" fontWeight={800} color="primary" sx={{ fontSize: '8rem', lineHeight: 1 }}>404</Typography>
      <Typography variant="h5" fontWeight={600} mb={1}>Page Not Found</Typography>
      <Typography color="text.secondary" mb={3}>The page you're looking for doesn't exist or has been moved.</Typography>
      <Button variant="contained" startIcon={<Home />} onClick={() => navigate('/')}>Go to Dashboard</Button>
    </Box>
  );
}
