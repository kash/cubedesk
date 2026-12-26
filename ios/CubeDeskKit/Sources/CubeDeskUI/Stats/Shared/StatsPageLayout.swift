import SwiftUI

struct StatsPageLayout<Leading: View, Trailing: View>: View {
	@ViewBuilder let leading: Leading
	@ViewBuilder let trailing: Trailing
	@Environment(\.usesTwoColumns) private var usesTwoColumns

	var body: some View {
		if usesTwoColumns {
			HStack(alignment: .top, spacing: Spacing.xl) {
				column { leading }
				column { trailing }
			}
		} else {
			column {
				leading
				trailing
			}
		}
	}

	private func column(@ViewBuilder _ content: () -> some View) -> some View {
		VStack(alignment: .leading, spacing: Spacing.l, content: content)
			.frame(maxWidth: .infinity, alignment: .topLeading)
	}
}
