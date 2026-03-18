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

  if (!vals && !label) return null;

  if (action === 'LOGIN') return label ? `Login: ${label}` : null;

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
    const preview = changes.slice(0, 3).join(' | ');
    return changes.length > 3 ? `${preview} (+${changes.length - 3} more)` : preview;
  }

  return label || null;
}

module.exports = buildAuditDetails;
