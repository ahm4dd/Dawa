import { Database, pharmacy } from '@dawa/database'
import { Injectable } from '@nestjs/common'
import { asc } from 'drizzle-orm'

import type {
  KnownPharmacy,
  PharmacyDirectory,
} from '@/modules/pharmacy/application/pharmacy-directory.js'

@Injectable()
export class DrizzlePharmacyDirectory implements PharmacyDirectory {
  constructor(private readonly database: Database) {}

  async list(): Promise<KnownPharmacy[]> {
    return this.database.current.select().from(pharmacy).orderBy(asc(pharmacy.number))
  }
}
