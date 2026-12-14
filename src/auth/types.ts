/*
 * Copyright 2025-2026 Nordeck IT + Consulting GmbH
 *
 * NeoBoard Standalone is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or (at your
 * option) any later version.
 *
 * NeoBoard Standalone is distributed in the hope that it will be useful, but
 * WITHOUT ANY WARRANTY; without even the implied warranty of MERCHANTABILITY
 * or FITNESS FOR A PARTICULAR PURPOSE.
 *
 * See the GNU Affero General Public License for more details.
 *
 * You should have received a copy of the GNU Affero General Public License
 * along with NeoBoard Standalone. If not, see <https://www.gnu.org/licenses/>.
 */
import Joi from 'joi';

export type MatrixCredentials = {
  // url of the homeserver selected during login
  homeserverUrl: string;
  // accessToken
  accessToken: string;
  // refreshToken, when falsy token cannot be refreshed
  refreshToken?: string;
  // User Id
  userId: string;
  // Device Id
  deviceId: string;
};

export const matrixCredentialsSchema = Joi.object({
  homeserverUrl: Joi.string().uri().required(),
  accessToken: Joi.string(),
  refreshToken: Joi.string(),
  deviceId: Joi.string().required(),
  userId: Joi.string().required(),
}).unknown(true); // allow extra fields for backward compatibility

export function isValidMatrixCredentials(
  data: unknown,
): data is MatrixCredentials {
  return !matrixCredentialsSchema.validate(data).error;
}
