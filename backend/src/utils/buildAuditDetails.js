const SKIP = new Set([
  'id',
  'created_at',
  'updated_at',
  'createdAt',
  'updatedAt',
  'password',
  'password_hash',
  'passwordHash',
  'is_active',
  'isActive',
]);

/**
 * Builds a human-readable summary string from audit log values.
 * Called at write time so list queries never need to fetch oldValues/newValues.
 */
function buildAuditDetails(action, entityType, oldValues, newValues) {
  const vals = newValues || oldValues;
  const label =
    vals?.name ||
    vals?.order_number ||
    vals?.reference_number ||
    vals?.username ||
    vals?.sku ||
    vals?.code ||
    null;

  if (action === 'LOGIN') return label ? `Login: ${label}` : 'Login';

  if (!vals && !label) return null;

  const normalizedEntityType = String(entityType || '').toLowerCase();
  const transactionType =
    vals?.type || vals?.transaction_type || vals?.transactionType || vals?.action || null;
  const transactionReference =
    vals?.reference_number || vals?.referenceNumber || vals?.reference || null;

  if (action === 'CREATE' && normalizedEntityType === 'transaction') {
    const parts = [];
    if (transactionType) parts.push(`Transaction type: ${transactionType}`);
    if (transactionReference) parts.push(`Reference: ${transactionReference}`);
    parts.push('Created transaction');
    return parts.join(' | ');
  }

  if (action === 'CREATE') return label ? `Created "${label}"` : `New ${entityType} created`;

  if (action === 'DELETE') return label ? `Deleted "${label}"` : `${entityType} deleted`;

  if (['APPROVE', 'REJECT', 'RECEIVE', 'CANCEL'].includes(action)) {
    return label ? `${action.charAt(0) + action.slice(1).toLowerCase()} order "${label}"` : null;
  }

  if (action === 'UPDATE' && oldValues && newValues) {
    const changes = [];
    for (const key of Object.keys(newValues)) {
      if (SKIP.has(key)) continue;
      const o = JSON.stringify(oldValues[key]);
      const n = JSON.stringify(newValues[key]);
      if (o !== n) changes.push(`${key}: ${oldValues[key]} → ${newValues[key]}`);
    }
    if (!changes.length) return 'No fields changed';
    return changes.join(' | ');
  }

  return label || null;
}

module.exports = buildAuditDetails;
