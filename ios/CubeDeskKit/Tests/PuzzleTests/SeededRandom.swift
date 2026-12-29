struct SeededRandom: RandomNumberGenerator {
	private var a: UInt32
	private var b: UInt32
	private var c: UInt32
	private var d: UInt32

	init(_ seed: String) {
		var h1: UInt32 = 1_779_033_703
		var h2: UInt32 = 3_144_134_277
		var h3: UInt32 = 1_013_904_242
		var h4: UInt32 = 2_773_480_762
		for code in seed.utf16.map(UInt32.init) {
			h1 = h2 ^ ((h1 ^ code) &* 597_399_067)
			h2 = h3 ^ ((h2 ^ code) &* 2_869_860_233)
			h3 = h4 ^ ((h3 ^ code) &* 951_274_213)
			h4 = h1 ^ ((h4 ^ code) &* 2_716_044_179)
		}
		h1 = (h3 ^ (h1 >> 18)) &* 597_399_067
		h2 = (h4 ^ (h2 >> 22)) &* 2_869_860_233
		h3 = (h1 ^ (h3 >> 17)) &* 951_274_213
		h4 = (h2 ^ (h4 >> 19)) &* 2_716_044_179
		a = h1 ^ h2 ^ h3 ^ h4
		b = h2 ^ h1
		c = h3 ^ h1
		d = h4 ^ h1
		for _ in 0..<16 {
			_ = next()
		}
	}

	mutating func next() -> UInt64 {
		let result = a &+ b &+ d
		d = d &+ 1
		a = b ^ (b >> 9)
		b = c &+ (c << 3)
		c = (c << 21 | c >> 11) &+ result
		return UInt64(result)
	}
}
