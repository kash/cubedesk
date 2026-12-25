public enum StickerColor: String, CaseIterable, Hashable, Sendable {
	case white = "W"
	case yellow = "Y"
	case green = "G"
	case blue = "B"
	case red = "R"
	case orange = "O"
	case darkGreen = "DG"
	case lightBlue = "LB"
	case purple = "PU"
	case pink = "PI"
	case cream = "CR"
	case gray = "GR"

	public var hex: UInt32 {
		switch self {
		case .white: 0xf7f7f5
		case .yellow: 0xffd60a
		case .green: 0x12c566
		case .blue: 0x1f62f0
		case .red: 0xe8303a
		case .orange: 0xff7a1a
		case .darkGreen: 0x0e9f45
		case .lightBlue: 0x6fd3ff
		case .purple: 0xa34dff
		case .pink: 0xff8ed4
		case .cream: 0xfff0b3
		case .gray: 0x98a1ac
		}
	}
}
