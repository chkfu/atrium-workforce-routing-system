import express from 'express';
import PbtIntakeController from './controller';
import AuthController from '../../../auth/controller';
import { TPbtIntakeBase, TSchemaBase, TUserBase } from '../../../util/types/schema_types';
import { enum_user_role } from '../../../util/enums';
import db_structure from '../../../util/config/db_structure';

//  Import router

const router = express.Router();

const pbt_intake_controller = new PbtIntakeController(
  db_structure.pbt_intakes.table,
  [...db_structure.pbt_intakes.columns] as Extract<keyof (TPbtIntakeBase & TSchemaBase), string>[], // remarks: for suit into string[] required
  db_structure.pbt_intakes.primary_key
);

const auth_controller = new AuthController(
  db_structure.sys_users.table,
  [...db_structure.sys_users.columns] as Extract<keyof (TUserBase & TSchemaBase), string>[],
  db_structure.sys_users.primary_key
);

//  Build routes

router
  .route('/')
  .get(
    auth_controller.access_control_token(),
    auth_controller.access_restrict_roles(enum_user_role.grade_2_manager, false),
    pbt_intake_controller.get_record_batch()
  )
  .post(
    auth_controller.access_control_token(),
    auth_controller.access_restrict_roles(enum_user_role.grade_2_manager, false),
    pbt_intake_controller.create_record_single()
  )
  .delete(
    auth_controller.access_control_token(),
    auth_controller.access_restrict_roles(enum_user_role.sys_admin, false),
    pbt_intake_controller.remove_record_batch()
  );

router
  .route('/activation')
  .patch(
    auth_controller.access_control_token(),
    auth_controller.access_restrict_roles(enum_user_role.grade_2_manager, false),
    pbt_intake_controller.update_record_active_batch()
  );

router
  .route('/empty')
  .delete(
    auth_controller.access_control_token(),
    auth_controller.access_restrict_roles(enum_user_role.sys_admin, false),
    pbt_intake_controller.empty_record_all()
  );

router
  .route('/:id')
  .get(
    auth_controller.access_control_token(),
    auth_controller.access_restrict_roles(enum_user_role.grade_2_manager, false),
    pbt_intake_controller.get_record_by_id()
  );

//  Testort

export default router;
