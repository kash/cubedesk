import CubeDeskCore
import SwiftUI

struct SolvesScreen: View {
	@Environment(AppModel.self) private var model
	@State private var list = SolveListModel()

	var body: some View {
		NavigationStack {
			Group {
				if model.library.count() > 0 {
					SolveListView(list: list, title: "Solves", textTitle: textTitle) {
						header
					} menuItems: {
						EmptyView()
					}
				} else if model.library.isLoaded {
					empty
				} else {
					ProgressView()
				}
			}
			.frame(maxWidth: .infinity, maxHeight: .infinity)
			.background(Palette.canvas)
			.navigationTitle("Solves")
		}
	}

	private var header: some View {
		VStack(alignment: .leading, spacing: Spacing.s) {
			SolveFilterChips(list: list)
			if let contents = list.contents, model.library.isLoaded, !contents.solves.isEmpty {
				SolveListSummary(contents: contents)
			}
		}
		.padding(.bottom, Spacing.m)
	}

	private var empty: some View {
		VStack(spacing: Spacing.l) {
			Text("Your solves will show up here")
				.font(.title3.weight(.medium))
				.multilineTextAlignment(.center)
			Button("Start timing") { model.tab = .timer }
				.buttonStyle(.primary)
				.fixedSize()
		}
		.padding(Spacing.xl)
	}

	private var textTitle: String {
		let count = CountText.solves(list.contents?.solves.count ?? 0)
		guard let username = model.account.account?.username, !username.isEmpty else { return count }
		return "\(count) by \(username)"
	}
}
