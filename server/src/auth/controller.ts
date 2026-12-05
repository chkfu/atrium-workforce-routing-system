import BaseController from '../core/BaseController';
import { TUserBase, TSchemaBase } from '../util/types/schema_types';
import UserService from './service';
import { Request, Response, NextFunction } from 'express';
import { handle_async } from '../infra/middlewares/handle_async';
import {
  verify_token_jwt,
  extract_token_from_header,
  access_check_user_exist,
  access_check_password_changed,
  set_cookie_token,
  clear_cookie_token,
} from './utils/handlers';
import loggers from '../infra/loggers';
import AuthError from '../util/errors/AuthError';
import { enum_user_role, enum_user_role_obj } from '../util/enums';
import { ROLE_RANK } from '../util/config/role_rank';

//  Controller class

class UserController extends BaseController<TUserBase & TSchemaBase> {
  //  Constructor
  constructor(
    table: string,
    columns: Extract<keyof (TUserBase & TSchemaBase), string>[],
    primary_key: string
  ) {
    const service = new UserService(table, columns, primary_key);
    super(table, columns, primary_key, service);
  }

  //  Methods

  //  ==========    LOGIN / LOGOUT / SIGNUP    ==========

  //  remarks: user registration
  //  POST  /api/v1/auth/register_new_user
  public register_new_user() {
    return handle_async(async (req: Request, res: Response, _) => {
      const records = await (this.service as UserService).register_new_user(req.body, req.user);
      res.status(200).json({
        status: 'success',
        data: {
          records,
        },
      });
    });
  }

  //  remarks: user login
  //  POST  /api/v1/auth/login_user
  public login_user() {
    return handle_async(async (req: Request, res: Response, _next: NextFunction) => {
      const result = await (this.service as UserService).login_user(req.body);
      set_cookie_token(res, result.token);
      res.status(200).json({
        status: 'success',
        message: 'Login successful.',
        token: result.token,
        data: {
          _id: result._id,
          first_name: result.first_name,
          last_name: result.last_name,
          candidate_id: result.candidate_id,
          staff_id: result.staff_id,
          user_role: result.user_role,
        },
      });
    });
  }

  //  remarks: user logout
  //  POST  /api/v1/auth/logout_user
  public logout_user() {
    return handle_async(async (req: Request, res: Response, _next: NextFunction) => {
      clear_cookie_token(res);
      res.status(200).json({
        status: 'success',
        message: 'Logout successful.',
      });
    });
  }

  //  remarks: restore session on page refresh, using the token already verified by access_control_token()
  //  GET  /api/v1/auth/check_login_status
  public check_login_status() {
    return handle_async(async (req: Request, res: Response, _next: NextFunction) => {
      const result = await (this.service as UserService).check_login_user(
        req.user!._id //  remarks: _id from req.user to prevent frontend polluted injection
      );
      res.status(200).json({
        status: 'success',
        data: result,
      });
    });
  }

  //  ==========    PASSWORD MANAGEMENT    ==========

  //  remarks: update password with self-access point
  public update_password_self() {
    return handle_async(async (req: Request, res: Response, _next: NextFunction) => {
      const result = await (this.service as UserService).update_password_self(req);
      set_cookie_token(res, result.token);
      res.status(200).json({
        status: 'success',
        message: 'New password has been adopted.',
        token: result.token,
      });
    });
  }

  //  remarks:  opt-out procedure, sending out tokens to proceed
  public reset_password_opt_out() {
    return handle_async(async (req: Request, res: Response, _next: NextFunction) => {
      await (this.service as UserService).reset_password_opt_out(req);
      //  remarks: network response
      res.status(200).json({
        status: 'success',
        message: 'Token sent. Pending for password reset.',
      });
    });
  }

  //  remarks:  opt-in procedure, receiving new passwords to be set
  public reset_password_opt_in() {
    return handle_async(async (req: Request, res: Response, _next: NextFunction) => {
      const result = await (this.service as UserService).reset_password_opt_in(req);
      set_cookie_token(res, result.token);
      //  remarks: network response
      res.status(200).json({
        status: 'success',
        ...result,
      });
    });
  }

  //  ==========    ACCESS MANAGEMENT    ==========

  //  remarks: access control, as middleware
  public access_control_token() {
    return handle_async(async (req: Request, _res: Response, next: NextFunction) => {
      //  learnt: (1) get token from request header
      const token: string | null = extract_token_from_header(req);
      //  learnt: (2) validate token
      //  remarks: the decoded item refers to object of id, iat, and exp
      const decoded = await verify_token_jwt(token);
      //  leanrt: (3) check user and password update date
      //  (a) user validation
      const user = await access_check_user_exist(this.service as UserService, decoded);
      //  (b) password date check, prevent obsolete tokens get accessed
      access_check_password_changed(user, decoded);
      if (!user.is_active) {
        const err_msg = '[AuthController] error: the user account has been locked.';
        loggers.auth_logger.error(err_msg);
        throw new AuthError(401, err_msg);
      }
      //  (4) assign to local
      //  remarks: return password will leave the trace as securoty concerns
      const { _password, _password_confirm, ...payload } = user;
      req.user = payload;
      next();
    });
  }

  //  remarks: middleware to restrict user access by permission rank, or self-access to their own record
  public access_restrict_roles(role_boundary: enum_user_role, enable_self_access: boolean) {
    return handle_async(async (req: Request, _res: Response, next: NextFunction) => {
      //  remarks: declaration
      const err_msg = '[AuthController] error: the action has not been permitted.';

      //  remarks: drop all request which user is not found
      if (!req.user || !enum_user_role_obj.includes(req.user.user_role)) {
        loggers.auth_logger.error(err_msg);
        throw new AuthError(403, err_msg);
      }

      //  remarks: (1) enable all staff who passed the criteria
      if (ROLE_RANK[req.user.user_role] >= ROLE_RANK[role_boundary]) {
        return next();
      }

      //  remarks: (2) user self-access
      if (!enable_self_access) {
        loggers.auth_logger.error(err_msg);
        throw new AuthError(403, err_msg);
      }
      //  remarks: extract current requester id
      const is_candidate = req.user.user_role === enum_user_role.candidate;
      const target_key = is_candidate ? 'candidate_id' : 'staff_id';
      const target_identifier = is_candidate ? req.user.candidate_id : req.user.staff_id;
      //  remarks: requested user details can be identified by params.id or user input
      const param_id = req.params.id as string | undefined;
      //  remarks: column-list routes identify the target via col_key/col_val instead of id
      const col_key = req.params.col_key as string | undefined;
      const col_val = req.params.col_val as string | undefined;

      //  remarks: (3) decide action
      //  remarks: (3a) server and client side target matched, enable action
      if (target_identifier != null && param_id != null && param_id === String(target_identifier)) {
        return next();
      }
      //  remarks: (3a-2) column-list route: col_key is candidate_id/staff_id and col_val matches
      if (
        target_identifier != null &&
        col_key === target_key &&
        col_val != null &&
        col_val === String(target_identifier)
      ) {
        return next();
      }

      //  remarks: failed result to errors
      loggers.auth_logger.error(err_msg);
      throw new AuthError(403, err_msg);
    });
  }
}

//  Export

export default UserController;
