const prisma = require('../config/prisma');
const bcrypt = require('bcryptjs');
const auditLog = require('../utils/auditLog');
const { formatPaginationResponse } = require('../utils/pagination');

const resolveOrganization = async (companyIdInput, departmentIdInput) => {
  const result = { companyId: null, departmentId: null, error: null };

  if (departmentIdInput !== undefined && departmentIdInput !== null && departmentIdInput !== '') {
    const departmentId = parseInt(departmentIdInput, 10);
    const dept = await prisma.department.findUnique({ where: { id: departmentId } });
    if (!dept) {
      result.error = 'Department not found.';
      return result;
    }
    result.departmentId = departmentId;
    result.companyId = dept.companyId;
  }

  if (companyIdInput !== undefined && companyIdInput !== null && companyIdInput !== '') {
    const companyId = parseInt(companyIdInput, 10);
    const company = await prisma.company.findUnique({ where: { id: companyId } });
    if (!company) {
      result.error = 'Company not found.';
      return result;
    }
    if (result.companyId !== null && result.companyId !== companyId) {
      result.error = 'Department does not belong to the selected company.';
      return result;
    }
    result.companyId = companyId;
  }

  return result;
};

// GET /api/users
exports.getAll = async (req, res, next) => {
  try {
    const {
      page = 1,
      limit = 20,
      search,
      role,
      company_id,
      department_id,
      is_active,
      show_archived,
      sort_by = 'created_at',
      sort_order = 'desc',
    } = req.query;
    const skip = (page - 1) * limit;
    const userSortMap = {
      first_name: 'firstName',
      last_name: 'lastName',
      email: 'email',
      is_active: 'isActive',
      created_at: 'createdAt',
    };
    const userSortField = userSortMap[sort_by] || 'createdAt';
    let where = {};

    if (search) {
      where.OR = [
        { username: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
        { firstName: { contains: search, mode: 'insensitive' } },
        { lastName: { contains: search, mode: 'insensitive' } },
      ];
    }
    if (role) {
      where.role = { name: role };
    }
    if (company_id) where.companyId = parseInt(company_id, 10);
    if (department_id) where.departmentId = parseInt(department_id, 10);
    if (is_active === 'true') where.isActive = true;
    else if (is_active === 'false') where.isActive = false;
    else if (show_archived === 'true') where.isActive = false;
    else where.isActive = true;

    const [users, total] = await Promise.all([
      prisma.user.findMany({
        where,
        include: {
          role: true,
          company: { select: { id: true, name: true, code: true } },
          department: { select: { id: true, name: true, code: true } },
        },
        orderBy: { [userSortField]: sort_order === 'asc' ? 'asc' : 'desc' },
        skip,
        take: parseInt(limit),
      }),
      prisma.user.count({ where }),
    ]);

    const rows = users.map((u) => ({
      id: u.id,
      username: u.username,
      email: u.email,
      first_name: u.firstName,
      last_name: u.lastName,
      avatar_url: u.avatarUrl,
      employee_code: u.employeeCode,
      company_id: u.companyId,
      company_name: u.company?.name || null,
      company_code: u.company?.code || null,
      department_id: u.departmentId,
      department_name: u.department?.name || null,
      department_code: u.department?.code || null,
      is_active: u.isActive,
      last_login: u.lastLogin,
      created_at: u.createdAt,
      role: u.role?.name,
      role_id: u.roleId,
    }));

    res.json(formatPaginationResponse(rows, total, parseInt(page), parseInt(limit)));
  } catch (err) {
    next(err);
  }
};

// GET /api/users/:id
exports.getById = async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.params.id },
      include: {
        role: true,
        company: { select: { id: true, name: true, code: true } },
        department: { select: { id: true, name: true, code: true } },
      },
    });
    if (!user) return res.status(404).json({ error: 'User not found.' });

    res.json({
      id: user.id,
      username: user.username,
      email: user.email,
      first_name: user.firstName,
      last_name: user.lastName,
      avatar_url: user.avatarUrl,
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
      updated_at: user.updatedAt,
      role: user.role?.name,
      role_id: user.roleId,
    });
  } catch (err) {
    next(err);
  }
};

// PUT /api/users/:id
exports.update = async (req, res, next) => {
  try {
    const {
      first_name,
      last_name,
      email,
      role_id,
      employee_code,
      company_id,
      department_id,
      is_active,
      avatar_url,
      password,
    } = req.body;
    const { id } = req.params;

    const existing = await prisma.user.findUnique({ where: { id }, include: { role: true } });
    if (!existing) return res.status(404).json({ error: 'User not found.' });

    // Allow users to update their own profile, or admins/managers to update others
    if (req.user.id !== id) {
      if (req.user.role === 'staff') {
        return res.status(403).json({ error: 'Staff can only update their own profile.' });
      }
      // Managers cannot edit admin accounts
      if (req.user.role === 'manager' && existing.role?.name === 'admin') {
        return res.status(403).json({ error: 'Managers cannot edit admin accounts.' });
      }
    }

    const data = {};
    if (first_name !== undefined) data.firstName = first_name;
    if (last_name !== undefined) data.lastName = last_name;
    if (email !== undefined) data.email = email;
    if (avatar_url !== undefined) data.avatarUrl = avatar_url;
    if (employee_code !== undefined) data.employeeCode = employee_code || null;
    if (password !== undefined && password !== '') {
      data.passwordHash = await bcrypt.hash(password, 12);
    }
    if (role_id !== undefined) {
      // Only admins can change roles
      if (req.user.role !== 'admin') {
        return res.status(403).json({ error: 'Only admins can change user roles.' });
      }
      // Admins cannot change their own role
      if (req.user.id === id) {
        return res.status(403).json({ error: 'Admin cannot change their own role.' });
      }
      data.roleId = parseInt(role_id, 10);
    }
    if (is_active !== undefined) {
      // Only admins/managers can change status
      if (req.user.role === 'staff') {
        return res.status(403).json({ error: 'Only admins/managers can change user status.' });
      }
      data.isActive = is_active;
    }

    if (company_id !== undefined || department_id !== undefined) {
      const org = await resolveOrganization(company_id, department_id);
      if (org.error) return res.status(400).json({ error: org.error });
      data.companyId = org.companyId;
      data.departmentId = org.departmentId;
    }

    const updated = await prisma.user.update({ where: { id }, data });

    await auditLog(req.user.id, 'UPDATE', 'user', id, existing, updated, req);

    res.json({
      message: 'User updated.',
      user: {
        id: updated.id,
        username: updated.username,
        email: updated.email,
        first_name: updated.firstName,
        last_name: updated.lastName,
        avatar_url: updated.avatarUrl,
        employee_code: updated.employeeCode,
        company_id: updated.companyId,
        department_id: updated.departmentId,
        is_active: updated.isActive,
        role_id: updated.roleId,
      },
    });
  } catch (err) {
    next(err);
  }
};

// DELETE /api/users/:id
exports.archive = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (id === req.user.id) {
      return res.status(400).json({ error: 'Cannot deactivate your own account.' });
    }

    // Managers cannot deactivate admin accounts
    const target = await prisma.user.findUnique({ where: { id }, include: { role: true } });
    if (target && req.user.role === 'manager' && target.role?.name === 'admin') {
      return res.status(403).json({ error: 'Managers cannot deactivate admin accounts.' });
    }

    const result = await prisma.user.updateMany({
      where: { id },
      data: { isActive: false },
    });
    if (result.count === 0) return res.status(404).json({ error: 'User not found.' });

    await auditLog(req.user.id, 'DEACTIVATE', 'user', id, null, null, req);
    res.json({ message: 'User deactivated.' });
  } catch (err) {
    next(err);
  }
};

// POST /api/users (Admin only)
exports.create = async (req, res, next) => {
  try {
    const {
      username,
      email,
      password,
      first_name,
      last_name,
      role_id,
      employee_code,
      company_id,
      department_id,
    } = req.body;

    if (!username || !email || !password || !first_name || !last_name) {
      return res.status(400).json({
        error: 'All fields are required: username, email, password, first_name, last_name.',
      });
    }

    const existing = await prisma.user.findFirst({
      where: { OR: [{ email }, { username }] },
    });
    if (existing) {
      return res.status(409).json({ error: 'User with this email or username already exists.' });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const org = await resolveOrganization(company_id, department_id);
    if (org.error) return res.status(400).json({ error: org.error });

    const user = await prisma.user.create({
      data: {
        username,
        email,
        passwordHash,
        firstName: first_name,
        lastName: last_name,
        employeeCode: employee_code || null,
        companyId: org.companyId,
        departmentId: org.departmentId,
        roleId: role_id ? parseInt(role_id) : 3,
      },
      include: {
        role: true,
        company: { select: { id: true, name: true, code: true } },
        department: { select: { id: true, name: true, code: true } },
      },
    });

    await auditLog(
      req.user.id,
      'CREATE',
      'user',
      user.id,
      null,
      { username, email, role_id: user.roleId },
      req,
    );

    res.status(201).json({
      message: 'User created.',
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
        is_active: user.isActive,
        role: user.role?.name,
        role_id: user.roleId,
      },
    });
  } catch (err) {
    next(err);
  }
};

// GET /api/users/roles
exports.getRoles = async (req, res, next) => {
  try {
    const roles = await prisma.role.findMany({ orderBy: { id: 'asc' } });
    res.json(
      roles.map((r) => ({
        id: r.id,
        name: r.name,
        description: r.description,
        created_at: r.createdAt,
      })),
    );
  } catch (err) {
    next(err);
  }
};
