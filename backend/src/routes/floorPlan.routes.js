const express = require('express');
const router = express.Router();
const floorPlanController = require('../controllers/floorPlan.controller');
const auth = require('../middleware/auth');
const roleCheck = require('../middleware/roleCheck');
const validators = require('../middleware/validators');
const validate = require('../middleware/validate');

router.get('/', auth, validators.pagination, validate, floorPlanController.getAll);
router.get('/:id', auth, validators.floorPlanIdParam, validate, floorPlanController.getById);
router.get('/:id/seats', auth, validators.floorPlanIdParam, validate, floorPlanController.getSeats);

router.post(
  '/',
  auth,
  roleCheck('admin', 'manager'),
  validators.createFloorPlan,
  validate,
  floorPlanController.create,
);

router.put(
  '/:id',
  auth,
  roleCheck('admin', 'manager'),
  validators.updateFloorPlan,
  validate,
  floorPlanController.update,
);

router.put(
  '/:id/layout',
  auth,
  roleCheck('admin', 'manager'),
  validators.updateFloorPlanLayout,
  validate,
  floorPlanController.updateLayout,
);

router.put(
  '/:id/restore',
  auth,
  roleCheck('admin'),
  validators.floorPlanIdParam,
  validate,
  floorPlanController.restore,
);

router.delete(
  '/:id',
  auth,
  roleCheck('admin'),
  validators.floorPlanIdParam,
  validate,
  floorPlanController.archive,
);

module.exports = router;
