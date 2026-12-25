import SwiftUI

struct TwoColumns<Leading: View, Trailing: View>: View {
	@ViewBuilder let leading: Leading
	@ViewBuilder let trailing: Trailing

	var body: some View {
		HStack(alignment: .top, spacing: Spacing.xxl) {
			VStack(alignment: .leading, spacing: Spacing.xxl) { leading }
				.frame(maxWidth: .infinity, alignment: .topLeading)
			VStack(alignment: .leading, spacing: Spacing.xxl) { trailing }
				.frame(maxWidth: .infinity, alignment: .topLeading)
		}
	}
}
