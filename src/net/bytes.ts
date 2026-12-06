const encoder = new TextEncoder()
const decoder = new TextDecoder('utf-8')

export const toBytes = (text: string) => Array.from(encoder.encode(text))

export const toText = (bytes: number[]) => decoder.decode(new Uint8Array(bytes))

export const bitsOf = (b: number) => Array.from({ length: 8 }, (_, i) => (b >> (7 - i)) & 1)

export const fromBits = (bits: number[]) => bits.reduce((acc, bit) => ((acc << 1) | bit) & 0xff, 0)

export const charLabel = (b: number) => (b >= 0x20 && b < 0x7f ? String.fromCharCode(b) : '')
