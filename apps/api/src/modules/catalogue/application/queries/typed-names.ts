import { Injectable } from '@nestjs/common'

import { CatalogueRepository } from '@/modules/catalogue/application/ports/catalogue.repository.js'
import {
  controlledIn,
  simplify,
  withoutStrength,
  wordsOf,
} from '@/modules/catalogue/domain/policies/search.js'

/**
 * `controlled`: nobody can ask for it here. `nearly-controlled`: written almost like such a name.
 * `listed`: a medicine of the list has this name, so the patient can choose that one. `recalled`: only
 * medicines have it of which all packs are recalled (FR-ADM-042).
 */
export type TypedNameKind = 'controlled' | 'nearly-controlled' | 'listed' | 'recalled' | 'free'

/** What the list knows about a name that a patient has typed (FR-REQ-017). */
@Injectable()
export class TypedNames {
  constructor(private readonly catalogue: CatalogueRepository) {}

  /** `all` is the name with strength and form: a blocked name may stand in any of them. */
  async kindOf(name: string, all: string): Promise<TypedNameKind> {
    if (await this.catalogue.namesControlled(all)) return 'controlled'
    // Before the list: a name that is right cannot be a slip of the pen.
    if (await this.#isNameOf('offered', name)) return 'listed'
    if (await this.#isOnlyRecalled(name)) return 'recalled'
    const [blocked, harmless] = await Promise.all([
      this.catalogue.controlledNames(),
      this.catalogue.harmlessWords(wordsOf(all.replaceAll('/', ' '))),
    ])
    return controlledIn(blocked, all, { isFinished: true, harmless }) ? 'nearly-controlled' : 'free'
  }

  /** Also with its strength, unless another strength is still on offer. */
  async #isOnlyRecalled(name: string): Promise<boolean> {
    if (await this.#isNameOf('recalled', name)) return true
    const alone = withoutStrength(name)
    if (alone === '' || alone === simplify(name)) return false
    return !(await this.#isNameOf('offered', alone)) && this.#isNameOf('recalled', alone)
  }

  async #isNameOf(among: 'offered' | 'recalled', name: string): Promise<boolean> {
    const typed = simplify(name)
    const found = await this.catalogue.find(wordsOf(name), { isSimilarEnough: false, among })
    return found.some(({ name: official, title, family, spellings, brands }) =>
      [official, title, family, ...spellings, ...brands].some((each) => simplify(each) === typed),
    )
  }
}
