import SwiftUI

struct TimerScreen: View {
	@Environment(AppModel.self) private var app
	@State private var model: TimerModel?

	var body: some View {
		ZStack {
			Palette.canvas.ignoresSafeArea()
			if let model { TimerView(model: model) }
		}
		.onAppear {
			if model == nil { model = TimerModel(app: app) }
			model?.isOnScreen = true
		}
		.onDisappear { model?.isOnScreen = false }
	}
}
