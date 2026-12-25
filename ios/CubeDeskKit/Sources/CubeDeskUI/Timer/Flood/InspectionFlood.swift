import SwiftUI

struct InspectionFlood: View {
	let model: TimerModel
	@State private var level: CGFloat = 1

	var body: some View {
		GeometryReader { proxy in
			ZStack {
				Color.black
				digits(Palette.text, in: proxy.size)
				color
					.overlay { digits(Palette.onAccent, in: proxy.size) }
					.mask(alignment: .bottom) {
						Rectangle()
							.frame(height: proxy.size.height)
							.scaleEffect(y: isOverrun ? 1 : level, anchor: .bottom)
					}
			}
		}
		.ignoresSafeArea()
		.allowsHitTesting(false)
		.accessibilityHidden(true)
		.onAppear(perform: drain)
	}

	private func digits(_ color: Color, in size: CGSize) -> some View {
		TimeStrip(
			content: .text(model.engine.inspection?.text ?? ""), font: model.font, color: color,
			maximumSize: 440, template: "00"
		)
		.frame(width: max(size.width - 64, 0), height: size.height * 0.62)
	}

	private var isOverrun: Bool {
		if case .counting = model.engine.inspection { false } else { true }
	}

	private var limit: Int { model.settings.inspectionDelay }

	private var color: Color {
		switch model.engine.inspection {
		case .counting(let left) where limit - left >= 12: Palette.red
		case .counting(let left) where limit - left >= 8: Palette.orange
		case .counting: Color(hex: 0xE9E9E4)
		default: Palette.red
		}
	}

	private func drain() {
		guard case .inspecting(let start) = model.engine.phase else { return }
		let elapsed = TimerMoment.now.seconds(since: start)
		let total = Double(max(limit, 1))
		level = 1 - min(elapsed / total, 1)
		withAnimation(.linear(duration: max(total - elapsed, 0))) { level = 0 }
	}
}
