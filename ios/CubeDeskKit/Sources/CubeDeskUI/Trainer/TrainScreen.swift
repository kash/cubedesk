import CubeDeskData
import SwiftUI

struct TrainScreen: View {
	let timer: TimerModel
	@State private var showsAlgorithms = false
	@State private var path: [AlgorithmPage] = []
	@State private var practice: PracticeSession?
	@Environment(AppModel.self) private var model

	var body: some View {
		VStack(spacing: 0) {
			ZStack {
				if !showsAlgorithms {
					NavigationStack {
						Backdrop().navigationTitle("Train")
					}
				}
				if showsAlgorithms || !path.isEmpty {
					NavigationStack(path: $path) {
						AlgorithmsHome(create: created)
							.navigationDestination(for: AlgorithmPage.self) { page in
								switch page {
								case .set(let set):
									AlgorithmSetScreen(set: set, create: created, practice: start) { path.append(.study($0)) }
								case .study(let id):
									TrainerStudy(id: id, practice: start)
								}
							}
					}
					.opacity(showsAlgorithms ? 1 : 0)
					.allowsHitTesting(showsAlgorithms)
					.accessibilityHidden(!showsAlgorithms)
				}
			}
			Picker("Train section", selection: $showsAlgorithms) {
				Text("Train").tag(false)
				Text("Algorithms").tag(true)
			}
			.pickerStyle(.segmented)
			.frame(maxWidth: 360)
			.padding(.horizontal, Spacing.margin)
			.padding(.vertical, Spacing.m)
			.frame(maxWidth: .infinity)
			.background {
				VStack(spacing: 0) {
					LinearGradient(colors: [.clear, Palette.canvas], startPoint: .top, endPoint: .bottom)
						.frame(height: 32)
					Palette.canvas
				}
				.padding(.top, -36)
				.ignoresSafeArea(edges: .bottom)
				.allowsHitTesting(false)
			}
		}
		.sensoryFeedback(.selection, trigger: showsAlgorithms)
		.fullScreenCover(item: $practice) { PracticeScreen(session: $0, timer: timer) }
		.task(id: showsAlgorithms) {
			if showsAlgorithms { await model.environment.trainer.load() }
		}
	}

	private func created(_ id: String) {
		guard let item = model.environment.trainer.caseByID(id) else { return }
		path = [.set(item.set), .study(id)]
	}

	private func start(_ cases: [TrainerCase]) {
		practice = PracticeSession(cases: cases.filter { !$0.setups.isEmpty }, timer: timer)
	}
}

enum AlgorithmPage: Hashable {
	case set(TrainerSet)
	case study(String)
}
