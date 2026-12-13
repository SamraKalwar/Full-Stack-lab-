import { Inject, Injectable } from '@nestjs/common';
import { FIXFLOW_STORE } from '../common/constants/tokens';
import { Role } from '../common/enums/role.enum';
import {
  CreateUserInput,
  FixFlowStore,
  UserRecord,
} from '../storage/fixflow-store.interface';

export interface SafeUser {
  id: number;
  fullName: string;
  email: string;
  role: Role;
  supportedCategoryIds: number[];
  createdAt: string;
}

@Injectable()
export class UsersService {
  constructor(@Inject(FIXFLOW_STORE) private readonly store: FixFlowStore) {}

  toSafeUser(user: UserRecord): SafeUser {
    return {
      id: user.id,
      fullName: user.fullName,
      email: user.email,
      role: user.role,
      supportedCategoryIds: [...user.supportedCategoryIds],
      createdAt: user.createdAt,
    };
  }

  async findById(id: number): Promise<UserRecord | null> {
    return this.store.findUserById(id);
  }

  async findByEmail(normalizedEmail: string): Promise<UserRecord | null> {
    return this.store.findUserByEmail(normalizedEmail);
  }

  async listByRole(role: Role): Promise<UserRecord[]> {
    return this.store.listUsersByRole(role);
  }

  async createUser(input: CreateUserInput): Promise<UserRecord> {
    return this.store.createUser(input);
  }
}
