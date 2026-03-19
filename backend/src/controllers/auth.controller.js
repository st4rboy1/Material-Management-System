const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const prisma = require('../config/prisma');
const auditLog = require('../utils/auditLog');
const { getPasswordPolicy, savePasswordPolicy } = require('../config/passwordPolicy');

// Generate JWT token
const generateToken = (userId) => {
  return jwt.sign({ userId }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '24h',
  });
};

// POST /api/auth/register
exports.register = async (req, res, next) => {
  try {
    const { username, email, password, first_name, last_name } = req.body;

    const existing = await prisma.user.findFirst({
      where: { OR: [{ email }, { username }] },
    });
    if (existing) {
      return res.status(409).json({ error: 'User with this email or username already exists.' });
    }

    // Always assign default staff role (role_id=3) on public registration
    const finalRoleId = 3;
    const passwordHash = await bcrypt.hash(password, 12);

    const user = await prisma.user.create({
      data: {
        username,
        email,
        passwordHash,
        firstName: first_name,
        lastName: last_name,
        roleId: finalRoleId,
      },
      select: { id: true, username: true, email: true, firstName: true, lastName: true },
    });

    const token = generateToken(user.id);
    await auditLog(user.id, 'REGISTER', 'user', user.id, null, { username, email }, req);

    res.status(201).json({
      message: 'Registration successful',
      token,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        first_name: user.firstName,
        last_name: user.lastName,
        role_id: finalRoleId,
      },
    });
  } catch (err) {
    next(err);
  }
};

// POST /api/auth/login
exports.login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    const user = await prisma.user.findUnique({
      where: { email },
      include: {
        role: true,
        company: { select: { id: true, name: true, code: true } },
        department: { select: { id: true, name: true, code: true } },
      },
    });

    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }
    if (!user.isActive) {
      return res.status(403).json({ error: 'Account is deactivated.' });
    }

    const isValidPassword = await bcrypt.compare(password, user.passwordHash);
    if (!isValidPassword) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { lastLogin: new Date() },
    });

    const token = generateToken(user.id);
    await auditLog(user.id, 'LOGIN', 'user', user.id, null, null, req);

    res.json({
      message: 'Login successful',
      token,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        first_name: user.firstName,
        last_name: user.lastName,
        employee_code: user.employeeCode,
        company_id: user.companyId,
        company_name: user.company?.name || null,
        company_code: user.company?.code || null,
        department_id: user.departmentId,
        department_name: user.department?.name || null,
        department_code: user.department?.code || null,
        role: user.role?.name,
        role_id: user.roleId,
      },
    });
  } catch (err) {
    next(err);
  }
};

// GET /api/auth/me
exports.getMe = async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      include: {
        role: true,
        company: { select: { id: true, name: true, code: true } },
        department: { select: { id: true, name: true, code: true } },
      },
    });

    res.json({
      id: user.id,
      username: user.username,
      email: user.email,
      first_name: user.firstName,
      last_name: user.lastName,
      employee_code: user.employeeCode,
      company_id: user.companyId,
      company_name: user.company?.name || null,
      company_code: user.company?.code || null,
      department_id: user.departmentId,
      department_name: user.department?.name || null,
      department_code: user.department?.code || null,
      is_active: user.isActive,
      last_login: user.lastLogin,
      created_at: user.createdAt,
      role: user.role?.name,
      role_id: user.roleId,
    });
  } catch (err) {
    next(err);
  }
};

// PUT /api/auth/change-password
exports.changePassword = async (req, res, next) => {
  try {
    const { current_password, new_password } = req.body;

    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: { passwordHash: true },
    });

    const isValid = await bcrypt.compare(current_password, user.passwordHash);
    if (!isValid) {
      return res.status(400).json({ error: 'Current password is incorrect.' });
    }

    const newHash = await bcrypt.hash(new_password, 12);
    await prisma.user.update({
      where: { id: req.user.id },
      data: { passwordHash: newHash },
    });

    await auditLog(req.user.id, 'CHANGE_PASSWORD', 'user', req.user.id, null, null, req);
    res.json({ message: 'Password changed successfully.' });
  } catch (err) {
    next(err);
  }
};

exports.verifyPassword = async (req, res, next) => {
  try {
    const { password } = req.body;
    if (!password) return res.status(400).json({ error: 'Password is required.' });
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: { passwordHash: true },
    });
    const isValid = await bcrypt.compare(password, user.passwordHash);
    if (!isValid) return res.status(401).json({ error: 'Incorrect password.' });
    res.json({ valid: true });
  } catch (err) {
    next(err);
  }
};

// GET /api/auth/password-policy
exports.getPasswordPolicy = async (req, res, next) => {
  try {
    const policy = getPasswordPolicy();
    res.json({
      min_length: policy.minLength,
      min_lowercase: policy.minLowercase,
      min_uppercase: policy.minUppercase,
      min_numbers: policy.minNumbers,
      min_symbols: policy.minSymbols,
    });
  } catch (err) {
    next(err);
  }
};

// PUT /api/auth/password-policy
exports.updatePasswordPolicy = async (req, res, next) => {
  try {
    const current = getPasswordPolicy();
    const updated = savePasswordPolicy({
      minLength: req.body.min_length ?? current.minLength,
      minLowercase: req.body.min_lowercase ?? current.minLowercase,
      minUppercase: req.body.min_uppercase ?? current.minUppercase,
      minNumbers: req.body.min_numbers ?? current.minNumbers,
      minSymbols: req.body.min_symbols ?? current.minSymbols,
    });

    await auditLog(
      req.user.id,
      'UPDATE_PASSWORD_POLICY',
      'security',
      'password_policy',
      current,
      updated,
      req,
    );

    res.json({
      message: 'Password policy updated.',
      policy: {
        min_length: updated.minLength,
        min_lowercase: updated.minLowercase,
        min_uppercase: updated.minUppercase,
        min_numbers: updated.minNumbers,
        min_symbols: updated.minSymbols,
      },
    });
  } catch (err) {
    next(err);
  }
};
