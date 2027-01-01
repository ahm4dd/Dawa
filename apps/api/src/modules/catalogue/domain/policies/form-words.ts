import { wordsOf } from './search.js'

/**
 * How people write a form, beside the words of the list. Typed names have a field for the form, so
 * blocking one of these would refuse nearly everything that is typed.
 */
const FORM_WORDS = new Set(
  [
    'tab tabs tablet tablets cap caps capsule capsules amp amps ampoule ampoules vial vials',
    'inj injection injections syr syrup susp suspension sol solution drop drops cream gel spray',
    'inhaler pen sachet sachets supp suppository suppositories powder box pack strip bottle',
    'حەب حەبی کەپسول دەرزی شروب دڵۆپە کرێم مەرهەم شیاف کیسە بەخاخ پاکەت',
    'حبوب حبة حب أقراص قرص كبسول كبسولة كبسولات حقن حقنة إبرة إبر أمبولة أمبولات شراب معلق محلول',
    'قطرة قطرات كريم مرهم تحاميل تحميلة بخاخ كيس أكياس علبة شريط',
  ].flatMap((line) => wordsOf(line)),
)

/** `key` is written as the search writes it, which keeps a full stop: "caps." */
export const isFormWord = (key: string): boolean =>
  key
    .split(/[ .]+/u)
    .filter(Boolean)
    .every((word) => FORM_WORDS.has(word))
