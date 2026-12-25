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
		VStack(spacing: 0) {
			ScreenHeader(title, trailing: { IconButton("Close", systemImage: "xmark") { dismiss() } })
				.padding(.horizontal, Spacing.margin)
				.padding(.top, Spacing.xl)
			if solved.count > Self.searchThreshold {
				SearchField(prompt: "Search \(title.lowercased())", text: $search)
					.padding(.horizontal, Spacing.margin)
					.padding(.bottom, Spacing.s)
			}
			list
		}
		.presentationDetents([.medium, .large])
		.presentationBackground(Palette.sheet)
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
			.padding(.horizontal, Spacing.margin - Spacing.m)
			.padding(.bottom, Spacing.xl)
		}
	}

	private func row(_ option: Option) -> some View {
		HStack(alignment: .firstTextBaseline, spacing: Spacing.m) {
			Text(option.name)
				.font(.system(.body, weight: .medium))
				.foregroundStyle(Palette.text)
			Spacer(minLength: 0)
			Text(count(of: option).map(CountText.number) ?? " ")
				.font(.system(.subheadline))
				.monospacedDigit()
				.foregroundStyle(Palette.secondaryText)
		}
		.lineLimit(1)
		.padding(.horizontal, Spacing.m)
		.frame(minHeight: 48)
		.background {
			if option.id == selection {
				Color.clear
					.background(Palette.surface, in: .rect(cornerRadius: Radius.tile, style: .continuous))
					.outlined(radius: Radius.tile)
			}
		}
		.contentShape(.rect)
		.accessibilityElement(children: .combine)
	}

	private func count(of option: Option) -> Int? {
		guard let counts else { return nil }
		return option.id.map { counts[$0] ?? 0 } ?? counts.values.reduce(0, +)
	}

	private func choose(_ option: Option) {
		Haptics.shared.select()
		onSelect(option.id)
		dismiss()
	}
}
