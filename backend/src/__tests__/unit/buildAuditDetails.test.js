const buildAuditDetails = require('../../utils/buildAuditDetails');

describe('buildAuditDetails', () => {
  describe('LOGIN action', () => {
    it('returns login message with label when name is present', () => {
      const result = buildAuditDetails('LOGIN', 'USER', null, { name: 'admin' });
      expect(result).toBe('Login: admin');
    });

    it('returns login message with username as label', () => {
      const result = buildAuditDetails('LOGIN', 'USER', null, { username: 'jdoe' });
      expect(result).toBe('Login: jdoe');
    });

    it('returns null when no label fields exist', () => {
      const result = buildAuditDetails('LOGIN', 'USER', null, { email: 'test@test.com' });
      expect(result).toBe('Login');
    });

    it('returns Login when no values are available', () => {
      const result = buildAuditDetails('LOGIN', 'USER', null, null);
      expect(result).toBe('Login');
    });
  });

  describe('CREATE action', () => {
    it('returns created message with label', () => {
      const result = buildAuditDetails('CREATE', 'MATERIAL', null, { name: 'Steel Rod' });
      expect(result).toBe('Created "Steel Rod"');
    });

    it('returns generic created message when no label', () => {
      const result = buildAuditDetails('CREATE', 'MATERIAL', null, { quantity: 100 });
      expect(result).toBe('New MATERIAL created');
    });

    it('uses sku as label fallback', () => {
      const result = buildAuditDetails('CREATE', 'MATERIAL', null, { sku: 'MAT-001' });
      expect(result).toBe('Created "MAT-001"');
    });

    it('uses order_number as label fallback', () => {
      const result = buildAuditDetails('CREATE', 'ORDER', null, { order_number: 'ORD-100' });
      expect(result).toBe('Created "ORD-100"');
    });

    it('uses reference_number as label fallback', () => {
      const result = buildAuditDetails('CREATE', 'ORDER', null, { reference_number: 'REF-50' });
      expect(result).toBe('Created "REF-50"');
    });

    it('includes transaction type and reference context on transaction create', () => {
      const result = buildAuditDetails('CREATE', 'transaction', null, {
        type: 'transfer',
        referenceNumber: 'TXN-123',
      });
      expect(result).toBe('Transaction type: transfer | Reference: TXN-123 | Created transaction');
    });

    it('includes transaction type even when reference is missing', () => {
      const result = buildAuditDetails('CREATE', 'transaction', null, {
        type: 'issue',
      });
      expect(result).toBe('Transaction type: issue | Created transaction');
    });

    it('uses code as label fallback', () => {
      const result = buildAuditDetails('CREATE', 'CATEGORY', null, { code: 'CAT-A' });
      expect(result).toBe('Created "CAT-A"');
    });
  });

  describe('DELETE action', () => {
    it('returns deleted message with label', () => {
      const result = buildAuditDetails('DELETE', 'MATERIAL', { name: 'Steel Rod' }, null);
      expect(result).toBe('Deleted "Steel Rod"');
    });

    it('returns generic deleted message when no label', () => {
      const result = buildAuditDetails('DELETE', 'MATERIAL', { quantity: 50 }, null);
      expect(result).toBe('MATERIAL deleted');
    });
  });

  describe('order actions (APPROVE, REJECT, RECEIVE, CANCEL)', () => {
    it.each(['APPROVE', 'REJECT', 'RECEIVE', 'CANCEL'])(
      'returns formatted message for %s action with label',
      (action) => {
        const expected = `${action.charAt(0) + action.slice(1).toLowerCase()} order "ORD-1"`;
        const result = buildAuditDetails(action, 'ORDER', null, { order_number: 'ORD-1' });
        expect(result).toBe(expected);
      },
    );

    it('returns null for order actions without a label', () => {
      const result = buildAuditDetails('APPROVE', 'ORDER', null, { quantity: 5 });
      expect(result).toBeNull();
    });
  });

  describe('UPDATE action', () => {
    it('lists changed fields', () => {
      const oldValues = { name: 'Old Name', quantity: 10 };
      const newValues = { name: 'New Name', quantity: 10 };
      const result = buildAuditDetails('UPDATE', 'MATERIAL', oldValues, newValues);
      expect(result).toBe('name: Old Name → New Name');
    });

    it('returns "No fields changed" when old and new are identical', () => {
      const oldValues = { name: 'Same', quantity: 10 };
      const newValues = { name: 'Same', quantity: 10 };
      const result = buildAuditDetails('UPDATE', 'MATERIAL', oldValues, newValues);
      expect(result).toBe('No fields changed');
    });

    it('skips sensitive/meta fields (id, passwordHash, updatedAt, etc.)', () => {
      const oldValues = { id: '1', passwordHash: 'old', name: 'A' };
      const newValues = { id: '2', passwordHash: 'new', name: 'A' };
      const result = buildAuditDetails('UPDATE', 'USER', oldValues, newValues);
      expect(result).toBe('No fields changed');
    });

    it('shows all changes when more than 3 fields are updated', () => {
      const oldValues = { a: 1, b: 2, c: 3, d: 4 };
      const newValues = { a: 10, b: 20, c: 30, d: 40 };
      const result = buildAuditDetails('UPDATE', 'MATERIAL', oldValues, newValues);
      expect(result).not.toContain('more');
      expect(result.split(' | ')).toHaveLength(4);
    });

    it('shows all changes when 3 or fewer', () => {
      const oldValues = { a: 1, b: 2 };
      const newValues = { a: 10, b: 20 };
      const result = buildAuditDetails('UPDATE', 'MATERIAL', oldValues, newValues);
      expect(result).not.toContain('more');
      expect(result.split(' | ')).toHaveLength(2);
    });

    it('falls back to label when only newValues provided (no oldValues)', () => {
      const result = buildAuditDetails('UPDATE', 'MATERIAL', null, { name: 'Widget' });
      expect(result).toBe('Widget');
    });
  });

  describe('edge cases', () => {
    it('returns null when both oldValues and newValues are null/undefined', () => {
      const result = buildAuditDetails('CREATE', 'MATERIAL', null, null);
      expect(result).toBeNull();
    });

    it('returns null when vals is undefined', () => {
      const result = buildAuditDetails('CREATE', 'MATERIAL', undefined, undefined);
      expect(result).toBeNull();
    });

    it('returns label for unrecognized action', () => {
      const result = buildAuditDetails('UNKNOWN_ACTION', 'MATERIAL', null, { name: 'Test' });
      expect(result).toBe('Test');
    });

    it('returns null for unrecognized action with no label', () => {
      const result = buildAuditDetails('UNKNOWN_ACTION', 'MATERIAL', null, { quantity: 5 });
      expect(result).toBeNull();
    });

    it('prefers name over other label fields', () => {
      const result = buildAuditDetails('CREATE', 'MATERIAL', null, {
        name: 'ByName',
        sku: 'BySku',
        username: 'ByUser',
      });
      expect(result).toBe('Created "ByName"');
    });
  });
});
