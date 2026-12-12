import { Role, User } from '@prisma/client';
import { prisma } from '../lib/prisma';

export interface CreateUserData {
  email: string;
  password: string;
  name: string;
  role?: Role;
}

export class UserRepository {
  async findByEmail(email: string): Promise<User | null> {
    return prisma.user.findUnique({ where: { email } });
  }

  async create(data: CreateUserData): Promise<User> {
    return prisma.user.create({
      data: {
        email: data.email,
        password: data.password,
        name: data.name,
        role: data.role ?? Role.USER,
      },
    });
  }
}

export const userRepository = new UserRepository();
