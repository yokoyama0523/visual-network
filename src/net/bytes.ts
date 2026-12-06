const span = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i)

const chars = (from: number, to: number, skip: string) =>
  span(from, to)
    .map((c) => String.fromCharCode(c))
    .filter((c) => !skip.includes(c))

const kana = [
  ...chars(0x3041, 0x3093, 'ぁぃぅぇぉゎゐゑ'),
  ...chars(0x30a1, 0x30f3, 'ヮヰヱヂ'),
  'ヴ',
  'ー',
  '、',
  '。',
  '「',
  '」',
]

const kanaCodes = [...span(0x80, 0xff), ...span(0x01, 0x1f), 0x7f]

const toCode = new Map<string, number>()
const toChar = new Map<number, string>()

for (const c of span(0x20, 0x7e)) {
  toCode.set(String.fromCharCode(c), c)
  toChar.set(c, String.fromCharCode(c))
}

kana.forEach((ch, i) => {
  toCode.set(ch, kanaCodes[i])
  toChar.set(kanaCodes[i], ch)
})

export const encodable = (text: string) => Array.from(text.normalize('NFKC')).filter((ch) => toCode.has(ch))

export const toBytes = (text: string) => encodable(text).map((ch) => toCode.get(ch) ?? 0)

export const charOf = (b: number) => toChar.get(b) ?? ''

export const toText = (bytes: number[]) => bytes.map(charOf).join('')

export const bitsOf = (b: number) => Array.from({ length: 8 }, (_, i) => (b >> (7 - i)) & 1)

export const fromBits = (bits: number[]) => bits.reduce((acc, bit) => ((acc << 1) | bit) & 0xff, 0)
