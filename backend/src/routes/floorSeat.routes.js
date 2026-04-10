const express = require('express');
const router = express.Router();
const floorSeatController = require('../controllers/floorSeat.controller');
const auth = require('../middleware/auth');
const roleCheck = require('../middleware/roleCheck');
const validators = require('../middleware/validators');
const validate = require('../middleware/validate');

router.post(
  '/',
  auth,
  roleCheck('admin', 'manager'),
  validators.createFloorSeat,
  validate,
  floorSeatController.create,
);

router.put(
  '/:id',
  auth,
  roleCheck('admin', 'manager'),
  validators.updateFloorSeat,
  validate,
  floorSeatController.update,
);

router.patch(
  '/:id/assign',
  auth,
  roleCheck('admin', 'manager'),
  validators.assignFloorSeat,
  validate,
  floorSeatController.assign,
);

router.delete(
  '/:id',
  auth,
  roleCheck('admin', 'manager'),
  validators.floorSeatIdParam,
  validate,
  floorSeatController.delete,
);

router.get(
  '/:id/materials',
  auth,
  validators.floorSeatIdParam,
  validate,
  floorSeatController.getMaterials,
);

module.exports = router;
