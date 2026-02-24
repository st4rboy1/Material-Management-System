import React from 'react';
import { Box, Typography, CircularProgress } from '@mui/material';

export default function PageHeader({ title, subtitle, action, loading }) {
  return (
    <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
      <Box>
        <Typography variant="h4">{title}</Typography>
        {subtitle && <Typography variant="body2" color="text.secondary">{subtitle}</Typography>}
      </Box>
      <Box display="flex" alignItems="center" gap={2}>
        {loading && <CircularProgress size={24} />}
        {action}
      </Box>
    </Box>
  );
}
