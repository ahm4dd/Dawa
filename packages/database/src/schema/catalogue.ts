import { sql } from 'drizzle-orm'
import { boolean, date, pgSchema, text, timestamp, uuid } from 'drizzle-orm/pg-core'

export const catalogue = pgSchema('catalogue')

const time = () => timestamp({ withTimezone: true })

/** `name`, `strength`, `route` and `officialForm` are the words of the source. */
export const product = catalogue.table('product', {
  id: uuid().primaryKey().defaultRandom(),
  /** The national code. Not unique. */
  code: text(),
  name: text().notNull(),
  strength: text().notNull(),
  route: text(),
  officialForm: text(),
  /** What a patient would call it, for the picture and the filter. */
  form: text({
    enum: [
      'tablet',
      'capsule',
      'syrup',
      'sachet',
      'drops',
      'inhaler',
      'injection',
      'cream',
      'suppository',
      'other',
    ],
  }).notNull(),
  source: text(),
  /** The same for all lines that are one medicine to a patient. */
  family: text().notNull(),
  /** What that medicine is called on its page. */
  title: text().notNull(),
  controlled: boolean().notNull(),
  status: text({ enum: ['active', 'hidden', 'recalled'] }).notNull(),
})

export const productName = catalogue.table('product_name', {
  productId: uuid().notNull(),
  language: text({ enum: ['en', 'ckb', 'ar'] }).notNull(),
  name: text().notNull(),
  searchKey: text().notNull(),
  kind: text({ enum: ['official', 'spelling', 'ingredient', 'brand'] }).notNull(),
  /** Whether a pharmacist has confirmed it. */
  checked: boolean().notNull(),
})

export const controlledName = catalogue.table('controlled_name', {
  searchKey: text().primaryKey(),
  /** Without spaces, for `names_controlled`. The database writes it. */
  joined: text()
    .notNull()
    .generatedAlwaysAs(sql`replace(catalogue.comparable(search_key), ' ', '')`),
  /** It stands in the national list. The import keeps the others (INV-09). */
  official: boolean().notNull().default(false),
  written: text(),
  addedAt: time(),
  addedBy: uuid(),
  removedAt: time(),
  removedBy: uuid(),
  inForce: boolean()
    .notNull()
    .generatedAlwaysAs(sql`official OR (added_at IS NOT NULL AND removed_at IS NULL)`),
})

/** What an authority has recalled. Without brand and batch: all packs, and the medicine with them. */
export const recall = catalogue.table('recall', {
  id: uuid().primaryKey().defaultRandom(),
  productId: uuid().notNull(),
  brand: text(),
  batch: text(),
  authority: text().notNull(),
  reference: text().notNull(),
  issuedOn: date({ mode: 'string' }).notNull(),
  recordedAt: time().notNull(),
  recordedBy: uuid().notNull(),
  endedAt: time(),
  endedBy: uuid(),
  /** What the medicine is again when a recall of all packs ends. The database writes it. */
  statusBefore: text({ enum: ['active', 'hidden'] }),
})
