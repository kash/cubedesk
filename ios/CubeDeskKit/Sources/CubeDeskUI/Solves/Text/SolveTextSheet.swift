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
		SheetPage("Share as text") {
			ScrollView {
				VStack(alignment: .leading, spacing: Spacing.m) {
					Text(preview)
						.font(.system(.footnote))
						.monospacedDigit()
						.foregroundStyle(Palette.text)
						.lineSpacing(5)
						.textSelection(.enabled)
						.frame(maxWidth: .infinity, alignment: .leading)
					if solves.count > Self.previewLimit {
						Text("\(CountText.number(solves.count - Self.previewLimit)) more when you copy or share")
							.font(.system(.footnote))
							.foregroundStyle(Palette.secondaryText)
					}
				}
				.padding(Spacing.l)
				.panel()
				.padding(.horizontal, Spacing.margin)
				.padding(.top, Spacing.xs)
				.padding(.bottom, Spacing.l)
			}
			.scrollIndicators(.hidden)
			.safeAreaInset(edge: .top, spacing: 0) { optionChips.padding(.top, Spacing.l).padding(.bottom, Spacing.s).background(Palette.canvas) }
			.safeAreaInset(edge: .bottom, spacing: 0) { buttons }
		} actions: {
			IconButton("Close", systemImage: "xmark") { dismiss() }
		}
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
		ScrollView(.horizontal) {
			HStack(spacing: Spacing.s) {
				chip("Scramble", \.scramble)
				chip("Event", \.event)
				chip("Date", \.date)
				chip("Notes", \.notes)
				if solves.count > 1 { chip("Oldest first", \.oldestFirst) }
			}
			.padding(.horizontal, Spacing.margin)
			.padding(.bottom, Spacing.xs)
		}
		.scrollIndicators(.hidden)
		.dynamicTypeSize(...DynamicTypeSize.accessibility1)
	}

	private func chip(_ title: String, _ option: WritableKeyPath<SolveText.Options, Bool>) -> some View {
		Button {
			Haptics.shared.select()
			withAnimation(Motion.snappy) { options[keyPath: option].toggle() }
		} label: {
			Pill(title, isSelected: options[keyPath: option])
				.contentShape(.rect.inset(by: -4))
		}
		.buttonStyle(PressFadeStyle())
		.accessibilityAddTraits(options[keyPath: option] ? .isSelected : [])
	}

	private var buttons: some View {
		HStack(spacing: Spacing.s) {
			Menu {
				ShareLink(
					"Text file", item: SolveTextFile(source: source, options: options, format: .text),
					preview: SharePreview(title)
				)
				ShareLink(
					"CSV file", item: SolveTextFile(source: source, options: options, format: .csv),
					preview: SharePreview(title)
				)
			} label: {
				Text("Share file")
			}
			.menuStyle(.button)
			.buttonStyle(.secondary)
			Button(hasCopied ? "Copied" : "Copy", action: copy)
				.buttonStyle(.primary)
				.disabled(isCopying)
		}
		.dynamicTypeSize(...DynamicTypeSize.xxLarge)
		.padding(.horizontal, Spacing.margin)
		.padding(.vertical, Spacing.m)
		.background(Palette.canvas)
	}

	private func copy() {
		isCopying = true
		let source = source
		let options = options
		Task {
			UIPasteboard.general.string = await Self.text(source, options)
			isCopying = false
			Haptics.shared.succeed()
			withAnimation(Motion.fade) { hasCopied = true }
		}
	}

	private nonisolated static func text(
		_ source: SolveText, _ options: SolveText.Options, limit: Int = .max
	) async -> String {
		await Task.detached(priority: .userInitiated) { source.text(options, limit: limit) }.value
	}
}
