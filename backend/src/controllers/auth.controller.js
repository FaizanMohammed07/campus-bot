import { Admin } from '../models/Admin.js';
import { signAdminToken } from '../middlewares/auth.js';
import { asyncHandler, ok } from '../utils/http.js';
import { UnauthorizedError } from '../utils/errors.js';

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const admin = await Admin.findOne({ email, active: true }).select('+passwordHash');
  if (!admin) throw new UnauthorizedError('Invalid credentials');

  const valid = await admin.verifyPassword(password);
  if (!valid) throw new UnauthorizedError('Invalid credentials');

  admin.lastLoginAt = new Date();
  await admin.save();

  const token = signAdminToken(admin);
  ok(res, {
    token,
    admin: { id: admin._id, email: admin.email, name: admin.name, role: admin.role },
  });
});

export const me = asyncHandler(async (req, res) => {
  const admin = await Admin.findById(req.admin.id).lean();
  if (!admin) throw new UnauthorizedError();
  ok(res, { id: admin._id, email: admin.email, name: admin.name, role: admin.role });
});
