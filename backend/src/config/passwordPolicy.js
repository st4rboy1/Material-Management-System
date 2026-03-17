const fs = require('fs');
const path = require('path');

const policyPath = path.join(__dirname, 'password-policy.json');

const DEFAULT_POLICY = {
    minLength: 8,
    minLowercase: 1,
    minUppercase: 1,
    minNumbers: 1,
    minSymbols: 1,
};

let cachedPolicy = null;

const toBoundedInt = (value, fallback, min = 0, max = 64) => {
    const parsed = Number.parseInt(value, 10);
    if (Number.isNaN(parsed)) return fallback;
    return Math.min(max, Math.max(min, parsed));
};

const normalizePolicy = (input = {}) => ({
    minLength: toBoundedInt(input.minLength, DEFAULT_POLICY.minLength, 6, 128),
    minLowercase: toBoundedInt(input.minLowercase, DEFAULT_POLICY.minLowercase, 0, 32),
    minUppercase: toBoundedInt(input.minUppercase, DEFAULT_POLICY.minUppercase, 0, 32),
    minNumbers: toBoundedInt(input.minNumbers, DEFAULT_POLICY.minNumbers, 0, 32),
    minSymbols: toBoundedInt(input.minSymbols, DEFAULT_POLICY.minSymbols, 0, 32),
});

const loadPolicyFromDisk = () => {
    if (!fs.existsSync(policyPath)) {
        const initial = { ...DEFAULT_POLICY };
        fs.writeFileSync(policyPath, `${JSON.stringify(initial, null, 2)}\n`, 'utf8');
        return initial;
    }

    try {
        const raw = fs.readFileSync(policyPath, 'utf8');
        return normalizePolicy(JSON.parse(raw));
    } catch (_error) {
        return { ...DEFAULT_POLICY };
    }
};

const getPasswordPolicy = () => {
    if (!cachedPolicy) {
        cachedPolicy = loadPolicyFromDisk();
    }
    return { ...cachedPolicy };
};

const savePasswordPolicy = (input) => {
    const normalized = normalizePolicy(input);
    fs.writeFileSync(policyPath, `${JSON.stringify(normalized, null, 2)}\n`, 'utf8');
    cachedPolicy = normalized;
    return { ...normalized };
};

const countMatches = (value, regex) => (value.match(regex) || []).length;

const describePasswordPolicy = (policy = getPasswordPolicy()) => {
    const requirements = [
        `${policy.minLength}+ characters`,
        `${policy.minUppercase}+ uppercase`,
        `${policy.minLowercase}+ lowercase`,
        `${policy.minNumbers}+ number`,
        `${policy.minSymbols}+ symbol`,
    ];
    return requirements.join(', ');
};

const validatePasswordAgainstPolicy = (password, policy = getPasswordPolicy()) => {
    const checks = {
        minLength: (password || '').length >= policy.minLength,
        minUppercase: countMatches(password || '', /[A-Z]/g) >= policy.minUppercase,
        minLowercase: countMatches(password || '', /[a-z]/g) >= policy.minLowercase,
        minNumbers: countMatches(password || '', /\d/g) >= policy.minNumbers,
        minSymbols: countMatches(password || '', /[^A-Za-z0-9]/g) >= policy.minSymbols,
    };

    const errors = [];
    if (!checks.minLength) errors.push(`must be at least ${policy.minLength} characters`);
    if (!checks.minUppercase) errors.push(`must include at least ${policy.minUppercase} uppercase letter(s)`);
    if (!checks.minLowercase) errors.push(`must include at least ${policy.minLowercase} lowercase letter(s)`);
    if (!checks.minNumbers) errors.push(`must include at least ${policy.minNumbers} number(s)`);
    if (!checks.minSymbols) errors.push(`must include at least ${policy.minSymbols} special character(s)`);

    return { valid: errors.length === 0, errors };
};

module.exports = {
    getPasswordPolicy,
    savePasswordPolicy,
    describePasswordPolicy,
    validatePasswordAgainstPolicy,
};
