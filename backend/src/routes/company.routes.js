const express = require('express');
const router = express.Router();
const companyController = require('../controllers/company.controller');
const auth = require('../middleware/auth');
const roleCheck = require('../middleware/roleCheck');
const validators = require('../middleware/validators');
const validate = require('../middleware/validate');

router.get('/', auth, validators.pagination, validate, companyController.getAll);
router.get('/:id', auth, validators.idParam, validate, companyController.getById);

router.post(
  '/',
  auth,
  roleCheck('admin', 'manager'),
  validators.createCompany,
  validate,
  companyController.create,
);

router.put(
  '/:id',
  auth,
  roleCheck('admin', 'manager'),
  validators.updateCompany,
  validate,
  companyController.update,
);

router.patch(
  '/:id',
  auth,
  roleCheck('admin', 'manager'),
  validators.idParam,
  validate,
  companyController.archive,
);

router.put(
  '/:id/restore',
  auth,
  roleCheck('admin', 'manager'),
  validators.idParam,
  validate,
  companyController.restore,
);

module.exports = router;
