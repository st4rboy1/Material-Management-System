const fs = require('fs');
const path = require('path');

const policyPath = path.join(__dirname, '../../config/password-policy.json');

describe('passwordPolicy', () => {
  let passwordPolicy;
  let existsSyncSpy;
  let readFileSyncSpy;
  let writeFileSyncSpy;

  beforeEach(() => {
    // Reset module cache so each test gets a fresh cachedPolicy
    jest.resetModules();

    // Spy on fs methods
    existsSyncSpy = jest.spyOn(fs, 'existsSync');
    readFileSyncSpy = jest.spyOn(fs, 'readFileSync');
    writeFileSyncSpy = jest.spyOn(fs, 'writeFileSync').mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  const requireFresh = () => {
    passwordPolicy = require('../../config/passwordPolicy');
    return passwordPolicy;
  };

  describe('getPasswordPolicy', () => {
    it('creates default policy file when it does not exist', () => {
      existsSyncSpy.mockReturnValue(false);

      const { getPasswordPolicy } = requireFresh();
      const policy = getPasswordPolicy();

      expect(writeFileSyncSpy).toHaveBeenCalledTimes(1);
      expect(policy).toEqual({
        minLength: 8,
        minLowercase: 1,
        minUppercase: 1,
        minNumbers: 1,
        minSymbols: 1,
      });
    });

    it('reads existing policy file from disk', () => {
      const diskPolicy = {
        minLength: 12,
        minLowercase: 2,
        minUppercase: 2,
        minNumbers: 2,
        minSymbols: 2,
      };
      existsSyncSpy.mockReturnValue(true);
      readFileSyncSpy.mockReturnValue(JSON.stringify(diskPolicy));

      const { getPasswordPolicy } = requireFresh();
      const policy = getPasswordPolicy();

      expect(policy).toEqual(diskPolicy);
    });

    it('returns cached policy on second call', () => {
      existsSyncSpy.mockReturnValue(false);

      const { getPasswordPolicy } = requireFresh();
      getPasswordPolicy();
      getPasswordPolicy();

      // writeFileSync called only once (on first load), proving cache works
      expect(writeFileSyncSpy).toHaveBeenCalledTimes(1);
    });

    it('returns a copy so mutations do not affect cache', () => {
      existsSyncSpy.mockReturnValue(false);

      const { getPasswordPolicy } = requireFresh();
      const p1 = getPasswordPolicy();
      p1.minLength = 999;
      const p2 = getPasswordPolicy();

      expect(p2.minLength).toBe(8);
    });

    it('falls back to defaults on JSON parse error', () => {
      existsSyncSpy.mockReturnValue(true);
      readFileSyncSpy.mockReturnValue('not valid json!!!');

      const { getPasswordPolicy } = requireFresh();
      const policy = getPasswordPolicy();

      expect(policy).toEqual({
        minLength: 8,
        minLowercase: 1,
        minUppercase: 1,
        minNumbers: 1,
        minSymbols: 1,
      });
    });
  });

  describe('savePasswordPolicy', () => {
    it('normalizes and writes policy to disk', () => {
      existsSyncSpy.mockReturnValue(false);

      const { savePasswordPolicy } = requireFresh();
      const result = savePasswordPolicy({ minLength: 10, minNumbers: 3 });

      expect(result.minLength).toBe(10);
      expect(result.minNumbers).toBe(3);
      expect(result.minLowercase).toBe(1);
      expect(result.minUppercase).toBe(1);
      expect(result.minSymbols).toBe(1);

      // The last writeFileSync call is from savePasswordPolicy
      const lastCall = writeFileSyncSpy.mock.calls[writeFileSyncSpy.mock.calls.length - 1];
      const written = JSON.parse(lastCall[1].trim());
      expect(written.minLength).toBe(10);
    });

    it('clamps values to valid bounds', () => {
      existsSyncSpy.mockReturnValue(false);

      const { savePasswordPolicy } = requireFresh();
      const result = savePasswordPolicy({ minLength: 3, minNumbers: 100 });

      // minLength min is 6, max is 128
      expect(result.minLength).toBe(6);
      // minNumbers max is 32
      expect(result.minNumbers).toBe(32);
    });

    it('updates cached policy', () => {
      existsSyncSpy.mockReturnValue(false);

      const { getPasswordPolicy, savePasswordPolicy } = requireFresh();
      getPasswordPolicy(); // loads default
      savePasswordPolicy({ minLength: 16 });
      const policy = getPasswordPolicy();

      expect(policy.minLength).toBe(16);
    });
  });

  describe('describePasswordPolicy', () => {
    it('returns human-readable description', () => {
      existsSyncSpy.mockReturnValue(false);

      const { describePasswordPolicy } = requireFresh();
      const desc = describePasswordPolicy({
        minLength: 8,
        minUppercase: 1,
        minLowercase: 1,
        minNumbers: 1,
        minSymbols: 1,
      });

      expect(desc).toBe('8+ characters, 1+ uppercase, 1+ lowercase, 1+ number, 1+ symbol');
    });

    it('uses current policy when no argument provided', () => {
      existsSyncSpy.mockReturnValue(false);

      const { describePasswordPolicy } = requireFresh();
      const desc = describePasswordPolicy();

      expect(desc).toContain('8+ characters');
    });
  });

  describe('validatePasswordAgainstPolicy', () => {
    const defaultPolicy = {
      minLength: 8,
      minLowercase: 1,
      minUppercase: 1,
      minNumbers: 1,
      minSymbols: 1,
    };

    it('returns valid for a compliant password', () => {
      existsSyncSpy.mockReturnValue(false);

      const { validatePasswordAgainstPolicy } = requireFresh();
      const result = validatePasswordAgainstPolicy('Abcdef1!', defaultPolicy);

      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('returns errors for too-short password', () => {
      existsSyncSpy.mockReturnValue(false);

      const { validatePasswordAgainstPolicy } = requireFresh();
      const result = validatePasswordAgainstPolicy('Ab1!', defaultPolicy);

      expect(result.valid).toBe(false);
      expect(result.errors).toContainEqual(expect.stringContaining('at least 8 characters'));
    });

    it('returns error when missing uppercase', () => {
      existsSyncSpy.mockReturnValue(false);

      const { validatePasswordAgainstPolicy } = requireFresh();
      const result = validatePasswordAgainstPolicy('abcdefg1!', defaultPolicy);

      expect(result.valid).toBe(false);
      expect(result.errors).toContainEqual(expect.stringContaining('uppercase'));
    });

    it('returns error when missing lowercase', () => {
      existsSyncSpy.mockReturnValue(false);

      const { validatePasswordAgainstPolicy } = requireFresh();
      const result = validatePasswordAgainstPolicy('ABCDEFG1!', defaultPolicy);

      expect(result.valid).toBe(false);
      expect(result.errors).toContainEqual(expect.stringContaining('lowercase'));
    });

    it('returns error when missing numbers', () => {
      existsSyncSpy.mockReturnValue(false);

      const { validatePasswordAgainstPolicy } = requireFresh();
      const result = validatePasswordAgainstPolicy('Abcdefg!', defaultPolicy);

      expect(result.valid).toBe(false);
      expect(result.errors).toContainEqual(expect.stringContaining('number'));
    });

    it('returns error when missing symbols', () => {
      existsSyncSpy.mockReturnValue(false);

      const { validatePasswordAgainstPolicy } = requireFresh();
      const result = validatePasswordAgainstPolicy('Abcdefg1', defaultPolicy);

      expect(result.valid).toBe(false);
      expect(result.errors).toContainEqual(expect.stringContaining('special character'));
    });

    it('returns multiple errors when multiple checks fail', () => {
      existsSyncSpy.mockReturnValue(false);

      const { validatePasswordAgainstPolicy } = requireFresh();
      const result = validatePasswordAgainstPolicy('abc', defaultPolicy);

      expect(result.valid).toBe(false);
      expect(result.errors.length).toBeGreaterThanOrEqual(3);
    });

    it('handles null/undefined password gracefully', () => {
      existsSyncSpy.mockReturnValue(false);

      const { validatePasswordAgainstPolicy } = requireFresh();
      const result = validatePasswordAgainstPolicy(null, defaultPolicy);

      expect(result.valid).toBe(false);
      expect(result.errors.length).toBeGreaterThan(0);
    });

    it('handles empty string password', () => {
      existsSyncSpy.mockReturnValue(false);

      const { validatePasswordAgainstPolicy } = requireFresh();
      const result = validatePasswordAgainstPolicy('', defaultPolicy);

      expect(result.valid).toBe(false);
    });

    it('passes with relaxed policy (all minimums at 0)', () => {
      existsSyncSpy.mockReturnValue(false);

      const relaxed = {
        minLength: 6,
        minLowercase: 0,
        minUppercase: 0,
        minNumbers: 0,
        minSymbols: 0,
      };

      const { validatePasswordAgainstPolicy } = requireFresh();
      const result = validatePasswordAgainstPolicy('abcdef', relaxed);

      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });
  });
});
