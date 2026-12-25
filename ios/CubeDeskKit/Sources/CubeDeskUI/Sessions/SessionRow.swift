import CubeDeskCore
import SwiftUI

struct SessionRow: View {
	let session: Session
	let overview: SessionOverview?
	let isCurrent: Bool
	let eventNames: String
	@Environment(\.dynamicTypeSize) private var typeSize

	var body: some View {
		HStack(spacing: Spacing.m) {
			VStack(alignment: .leading, spacing: 3) {
				if isCurrent, typeSize.isAccessibilitySize { currentMark }
				HStack(spacing: Spacing.s) {
					Text(session.name.isEmpty ? "Untitled session" : session.name)
						.font(.body.weight(.semibold))
						.foregroundStyle(Palette.text)
						.lineLimit(typeSize.isAccessibilitySize ? 3 : 1)
					if isCurrent, !typeSize.isAccessibilitySize { currentMark }
				}
				Text(details)
					.font(.subheadline)
					.foregroundStyle(Palette.secondaryText)
				Text(lastUsed)
					.font(.footnote)
					.foregroundStyle(Palette.tertiaryText)
			}
			.lineLimit(typeSize.isAccessibilitySize ? 3 : 1)
			Spacer(minLength: 0)
			if let times = overview?.recentTimes, times.count > 2, !typeSize.isAccessibilitySize {
				Sparkline(newestFirst: times)
			}
		}
		.padding(.vertical, Spacing.s)
		.contentShape(.rect)
		.accessibilityElement(children: .combine)
	}

	private var currentMark: some View {
		Text("Current")
			.font(.caption2.weight(.semibold))
			.foregroundStyle(Palette.onAccent)
			.padding(.horizontal, 7)
			.padding(.vertical, 2)
			.background(Palette.white, in: .capsule)
			.fixedSize()
	}

	private var details: String {
		let count = CountText.solves(overview?.solveCount ?? 0)
		return eventNames.isEmpty ? count : "\(count) · \(eventNames)"
	}

	private var lastUsed: String {
		overview?.lastSolve.map { DateText.relative($0) } ?? "Created \(DateText.relative(session.createdAt))"
	}
}
