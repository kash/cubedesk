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

	public func hex(for scrambleTypeID: String) -> UInt32 {
		scrambleTypeID == "minx" ? MegaminxDrawing.palette[self] ?? hex : hex
	}

	public var hex: UInt32 {
		switch self {
		case .white: 0xf2f2f0
		case .yellow: 0xffcb00
		case .green: 0x00b257
		case .blue: 0x0f55ee
		case .red: 0xe01b2b
		case .orange: 0xff6506
		case .darkGreen: 0x087a3c
		case .lightBlue: 0x6fd3ff
		case .purple: 0xa34dff
		case .pink: 0xff8ed4
		case .cream: 0xfff0b3
		case .gray: 0x98a1ac
		}
	}
}
