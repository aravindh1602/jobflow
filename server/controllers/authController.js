const bcrypt = require('bcrypt');
const userModel = require('../models/userModel');
const { signToken } = require('../utils/jwt');
const { success, failure } = require('../utils/responseHelper');

async function register(req, res, next) {
  try {
    const { name, email, password } = req.body;

    const existing = await userModel.findByEmail(email);
    if (existing) {
      return failure(res, 'Email is already registered', 409);
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await userModel.createUser({ name, email, passwordHash });
    const token = signToken({ id: user.id, email: user.email });

    return success(res, { user, token }, 'Registered successfully', 201);
  } catch (err) {
    next(err);
  }
}

async function login(req, res, next) {
  try {
    const { email, password } = req.body;
    const user = await userModel.findByEmail(email);
    console.log("user",user)
    if (!user) {
      return failure(res, 'Invalid email or password', 401);
    }

    const match = await bcrypt.compare(password, user.password_hash);
    if (!match) {
      return failure(res, 'Invalid email or password', 401);
    }

    const token = signToken({ id: user.id, email: user.email });
    return success(res, {
      user: { id: user.id, name: user.name, email: user.email },
      token,
    }, 'Logged in successfully');
  } catch (err) {
    next(err);
  }
}

async function me(req, res, next) {
  try {
    const user = await userModel.findById(req.user.id);
    return success(res, { user });
  } catch (err) {
    next(err);
  }
}

module.exports = { register, login, me };
