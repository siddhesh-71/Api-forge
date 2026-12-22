import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { UserModel } from "../models/User.js";
import type { ApiUser } from "../types/apiforge.js";
import { AppError, Errors } from "../lib/errors.js";
import type { LoginInput, RegisterInput, UpdateProfileInput } from "../validators/auth.schema.js";
import { toApiUser } from "./mappers.js";

const BCRYPT_ROUNDS = 12;

let timingPlaceholderHash: string | null = null;
async function getTimingPlaceholderHash(): Promise<string> {
  timingPlaceholderHash ??= await bcrypt.hash("apiforge-timing-placeholder", BCRYPT_ROUNDS);
  return timingPlaceholderHash;
}

export async function registerUser(input: RegisterInput): Promise<ApiUser> {
  const existing = await UserModel.findOne({ email: input.email });
  if (existing) {
    throw Errors.conflict("An account with this email already exists.");
  }

  const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);
  const doc = await UserModel.create({
    name: input.name,
    email: input.email,
    passwordHash,
  });

  return toApiUser(doc);
}

export async function loginUser(input: LoginInput): Promise<ApiUser> {
  const doc = await UserModel.findOne({ email: input.email });
  const hash = doc?.passwordHash ?? (await getTimingPlaceholderHash());
  const passwordMatches = await bcrypt.compare(input.password, hash);

  if (!doc || !passwordMatches) {
    throw new AppError(401, "INVALID_CREDENTIALS", "Invalid email or password.");
  }

  return toApiUser(doc);
}

export async function getUserById(id: string): Promise<ApiUser | null> {
  if (!mongoose.Types.ObjectId.isValid(id)) return null;
  const doc = await UserModel.findById(id);
  return doc ? toApiUser(doc) : null;
}

export async function updateProfile(userId: string, input: UpdateProfileInput): Promise<ApiUser> {
  const doc = await UserModel.findByIdAndUpdate(
    userId,
    { $set: { name: input.name } },
    { new: true },
  );

  if (!doc) {
    throw Errors.notFound("User account not found.");
  }
  return toApiUser(doc);
}
