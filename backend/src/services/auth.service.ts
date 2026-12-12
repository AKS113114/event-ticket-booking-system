import { Role, User } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { AppError } from '../errors/AppError';
import { userRepository, UserRepository } from '../repositories/user.repository';
import { signAuthToken } from '../utils/jwt';
import { LoginInput, RegisterInput } from '../validators/auth.validator';

export interface PublicUser {
  id: number;
  email: string;
  name: string;
  role: Role;
  createdAt: Date;
}

export interface AuthResult {
  user: PublicUser;
  token: string;
}

function toPublicUser(user: User): PublicUser {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    createdAt: user.createdAt,
  };
}

export class AuthService {
  constructor(private readonly users: UserRepository = userRepository) {}

  async register(input: RegisterInput): Promise<AuthResult> {
    const normalizedEmail = input.email.toLowerCase();
    const existing = await this.users.findByEmail(normalizedEmail);
    if (existing) {
      throw new AppError(409, 'Email already registered');
    }

    const hashedPassword = await bcrypt.hash(input.password, 10);
    const user = await this.users.create({
      email: normalizedEmail,
      password: hashedPassword,
      name: input.name,
      role: Role.USER,
    });

    const token = signAuthToken({
      userId: user.id,
      email: user.email,
      role: user.role,
    });

    return { user: toPublicUser(user), token };
  }

  async login(input: LoginInput): Promise<AuthResult> {
    const normalizedEmail = input.email.toLowerCase();
    const user = await this.users.findByEmail(normalizedEmail);
    if (!user) {
      throw new AppError(401, 'Invalid email or password');
    }

    const isValid = await bcrypt.compare(input.password, user.password);
    if (!isValid) {
      throw new AppError(401, 'Invalid email or password');
    }

    const token = signAuthToken({
      userId: user.id,
      email: user.email,
      role: user.role,
    });

    return { user: toPublicUser(user), token };
  }
}

export const authService = new AuthService();
