const express = require('express');
const router = express.Router();
const employeeController = require('../controllers/employee.controller');
const auth = require('../middleware/auth');
const roleCheck = require('../middleware/roleCheck');
const validators = require('../middleware/validators');
const validate = require('../middleware/validate');

router.get('/', auth, validators.pagination, validate, employeeController.getAll);
router.get(
  '/:id/materials-issued',
  auth,
  validators.idParam,
  validate,
  employeeController.getIssuedMaterials,
);
router.get('/:id', auth, validators.idParam, validate, employeeController.getById);

router.post(
  '/',
  auth,
  roleCheck('admin', 'manager'),
  validators.createEmployee,
  validate,
  employeeController.create,
);

router.put(
  '/:id',
  auth,
  roleCheck('admin', 'manager'),
  validators.updateEmployee,
  validate,
  employeeController.update,
);

router.patch(
  '/:id',
  auth,
  roleCheck('admin', 'manager'),
  validators.idParam,
  validate,
  employeeController.archive,
);

router.put(
  '/:id/restore',
  auth,
  roleCheck('admin', 'manager'),
  validators.idParam,
  validate,
  employeeController.restore,
);

module.exports = router;
