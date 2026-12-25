import SwiftUI

public struct PickerLabel: View {
	private let title: String

	public init(_ title: String) {
		self.title = title
	}

	public var body: some View {
		HStack(spacing: 7) {
			Text(title).lineLimit(1)
			Image(systemName: "chevron.down")
				.font(.system(size: 11, weight: .medium))
				.foregroundStyle(Palette.secondaryText)
		}
	}
}
