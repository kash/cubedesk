import CubeDeskCore
import SwiftUI
import UIKit

struct SolveTextSheet: View {
	private static let previewLimit = 200

	let title: String
	var time: Double?
	let solves: [Solve]
	var droppedIDs: Set<String> = []
	@Environment(AppModel.self) private var model
	@Environment(\.dismiss) private var dismiss
	@State private var options = SolveText.Options()
	@State private var preview = ""
	@State private var hasCopied = false
	@State private var isCopying = false

	var body: some View {
		NavigationStack {
			ScrollView {
				VStack(alignment: .leading, spacing: Spacing.l) {
					optionChips
					Text(preview)
						.font(.footnote.monospaced())
						.foregroundStyle(Palette.text)
						.lineSpacing(5)
						.textSelection(.enabled)
						.frame(maxWidth: .infinity, alignment: .leading)
						.padding(.horizontal, Spacing.l)
					if solves.count > Self.previewLimit {
						Text("\(CountText.number(solves.count - Self.previewLimit)) more when you copy or share")
							.font(.footnote)
							.foregroundStyle(Palette.tertiaryText)
							.padding(.horizontal, Spacing.l)
					}
				}
				.padding(.vertical, Spacing.m)
			}
			.background(Palette.canvas)
			.navigationTitle("Solves as text")
			.navigationBarTitleDisplayMode(.inline)
			.toolbar {
				ToolbarItem(placement: .cancellationAction) {
					Button("Close", systemImage: "xmark") { dismiss() }
				}
				ToolbarItem(placement: .primaryAction) { shareMenu }
			}
			.safeAreaInset(edge: .bottom) {
				Button(hasCopied ? "Copied" : "Copy", action: copy)
					.buttonStyle(.primary)
					.disabled(isCopying)
					.padding(.horizontal, Spacing.xl)
					.padding(.vertical, Spacing.m)
					.background {
						LinearGradient(colors: [.clear, Palette.canvas], startPoint: .top, endPoint: .center)
							.ignoresSafeArea()
					}
			}
		}
		.sensoryFeedback(.success, trigger: hasCopied) { _, copied in copied }
		.task(id: options) {
			hasCopied = false
			preview = await Self.text(source, options, limit: Self.previewLimit)
		}
	}

	private var source: SolveText {
		SolveText(
			title: title, time: time, solves: solves, droppedIDs: droppedIDs,
			decimals: model.settings.timerDecimalPoints,
			eventNames: Dictionary(model.settings.eventTypes.map { ($0.id, $0.name) }) { first, _ in first }
		)
	}

	private var optionChips: some View {
		ScrollView(.horizontal, showsIndicators: false) {
			HStack(spacing: Spacing.s) {
				chip("Scramble", \.scramble)
				chip("Event", \.event)
				chip("Date", \.date)
				chip("Notes", \.notes)
				chip("Oldest first", \.oldestFirst)
			}
			.padding(.horizontal, Spacing.l)
		}
	}

	private func chip(_ title: String, _ option: WritableKeyPath<SolveText.Options, Bool>) -> some View {
		Button {
			options[keyPath: option].toggle()
		} label: {
			Pill(title, isSelected: options[keyPath: option]).frame(minHeight: ControlHeight.compact)
		}
		.buttonStyle(.plain)
		.accessibilityAddTraits(options[keyPath: option] ? .isSelected : [])
	}

	private var shareMenu: some View {
		Menu("Share", systemImage: "square.and.arrow.up") {
			ShareLink(
				"Text file", item: SolveTextFile(source: source, options: options, format: .text),
				preview: SharePreview(title)
			)
			ShareLink(
				"CSV file", item: SolveTextFile(source: source, options: options, format: .csv),
				preview: SharePreview(title)
			)
		}
	}

	private func copy() {
		isCopying = true
		let source = source
		let options = options
		Task {
			UIPasteboard.general.string = await Self.text(source, options)
			isCopying = false
			withAnimation(Motion.fade) { hasCopied = true }
		}
	}

	private nonisolated static func text(
		_ source: SolveText, _ options: SolveText.Options, limit: Int = .max
	) async -> String {
		await Task.detached(priority: .userInitiated) { source.text(options, limit: limit) }.value
	}
}
