import CubeDeskCore
import SwiftUI

struct StatsPicker: View {
	struct Option: Identifiable, Hashable {
		let id: String?
		let name: String
	}

	private static let searchThreshold = 10

	let title: String
	let options: [Option]
	let selection: String?
	let solves: [Solve]
	let key: @Sendable (Solve) -> String?
	let onSelect: (String?) -> Void
	@State private var counts: [String: Int]?
	@State private var search = ""
	@Environment(\.dismiss) private var dismiss

	private var solved: [Option] {
		guard counts != nil else { return [] }
		return options.filter { $0.id == nil || $0.id == selection || count(of: $0) ?? 0 > 0 }
	}

	private var shown: [Option] {
		search.isEmpty ? solved : solved.filter { $0.name.localizedStandardContains(search) }
	}

	var body: some View {
		NavigationStack {
			Group {
				if solved.count > Self.searchThreshold {
					list.searchable(text: $search, placement: .navigationBarDrawer(displayMode: .always))
				} else {
					list
				}
			}
			.navigationTitle(title)
			.navigationBarTitleDisplayMode(.inline)
			.toolbar {
				ToolbarItem(placement: .cancellationAction) {
					Button("Close", systemImage: "xmark") { dismiss() }
				}
			}
		}
		.presentationDetents([.medium, .large])
		.presentationDragIndicator(.visible)
		.task {
			let (solves, key) = (solves, key)
			counts = await Task.detached(priority: .userInitiated) {
				solves.reduce(into: [:]) { counts, solve in
					if let id = key(solve) { counts[id, default: 0] += 1 }
				}
			}.value
		}
	}

	private var list: some View {
		ScrollView {
			LazyVStack(spacing: 0) {
				ForEach(shown) { option in
					Button { choose(option) } label: { row(option) }
						.buttonStyle(PressFadeStyle())
						.accessibilityAddTraits(option.id == selection ? .isSelected : [])
				}
			}
			.padding(.horizontal, Spacing.margin - Spacing.l)
			.padding(.bottom, Spacing.xl)
		}
	}

	private func row(_ option: Option) -> some View {
		HStack(alignment: .firstTextBaseline, spacing: Spacing.m) {
			Text(option.name)
				.font(.system(.body, weight: .semibold))
				.foregroundStyle(Palette.text)
			Spacer(minLength: 0)
			Text(count(of: option).map(CountText.number) ?? " ")
				.numerals(24)
				.foregroundStyle(Palette.secondaryText)
		}
		.lineLimit(1)
		.padding(.horizontal, Spacing.l)
		.frame(minHeight: 56)
		.background {
			if option.id == selection {
				RoundedRectangle(cornerRadius: Radius.field, style: .continuous).fill(Palette.raised)
			}
		}
		.contentShape(.rect)
		.accessibilityElement(children: .combine)
	}

	private func count(of option: Option) -> Int? {
		guard let id = option.id else { return solves.count }
		return counts.map { $0[id] ?? 0 }
	}

	private func choose(_ option: Option) {
		Haptics.shared.select()
		onSelect(option.id)
		dismiss()
	}
}
