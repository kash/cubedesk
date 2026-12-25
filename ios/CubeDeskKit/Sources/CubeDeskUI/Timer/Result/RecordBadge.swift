import SwiftUI

struct RecordBadge: View {
	let model: TimerModel

	var body: some View {
		if model.showsChrome, let record = model.latest.record {
			RecordLabel(title: record.title(eventName: model.event.name))
				.fixedSize()
				.allowsHitTesting(false)
				.transition(.opacity)
		}
	}
}

struct RecordLabel: View {
	let title: String

	var body: some View {
		Text(title)
			.font(.system(.footnote, weight: .medium))
			.foregroundStyle(Palette.green)
			.padding(.horizontal, 11)
			.frame(minHeight: 30)
			.background(Palette.green.opacity(0.1), in: .rect(cornerRadius: 8, style: .continuous))
			.overlay {
				RoundedRectangle(cornerRadius: 8, style: .continuous).strokeBorder(Palette.green.opacity(0.35), lineWidth: 1)
			}
	}
}
