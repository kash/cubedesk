import CubeDeskCore
import SwiftUI

struct TimerSheets: ViewModifier {
	@Bindable var model: TimerModel

	func body(content: Content) -> some View {
		@Bindable var app = model.app
		@Bindable var latest = model.latest
		content
			.accessibilityHidden(app.showsSettings)
			.fullScreenCover(isPresented: $app.showsSettings) {
				SettingsScreen()
					.accessibilityAddTraits(.isModal)
					.background { TabBarFader(isHidden: true) }
			}
			.sheet(item: $model.sheet, content: sheet)
			.alert("Delete this solve?", isPresented: $latest.solveToDelete.isPresent(), presenting: latest.solveToDelete) { id in
				Button("Cancel", role: .cancel) {}
				Button("Delete", role: .destructive) { latest.delete(id) }
			} message: { id in
				if let solve = model.library.solve(id: id) {
					Text(TimeFormat.string(solve.time, decimals: model.decimals))
				}
			}
	}

	@ViewBuilder
	private func sheet(_ sheet: TimerSheet) -> some View {
		switch sheet {
		case .newSession:
			NewSessionSheet()
		case .sessions:
			NavigationStack {
				SessionsScreen(allowsAll: false) { session in
					if let session, session.id != model.library.currentSession?.id {
						model.library.switchSession(to: session.id)
					}
					model.sheet = nil
				}
			}
		case .inspection:
			InspectionOptions()
		case .shortcuts:
			SheetPage("Swipe shortcuts") {
				VStack(spacing: Spacing.l) {
					SwipePractice()
					Text("Try it on the sample time. Nothing gets saved.")
						.font(.subheadline)
						.foregroundStyle(Palette.secondaryText)
						.multilineTextAlignment(.center)
				}
				.padding(.horizontal, Spacing.margin)
			} actions: { EmptyView() }
			.presentationContentInteraction(.scrolls)
			.presentationBackground(Palette.canvas)
		case .solve(let id): SolveDetailSheet(solveID: id)
		case .average(let title, let time, let solves):
			AverageDetailSheet(title: title, time: time, solves: solves)
		case .connectCube:
			ConnectCubeSheet(cube: model.cube)
		case .connectTimer:
			ConnectTimerSheet(manager: model.smartTimer.manager)
		case .manageCubes:
			ManageDevicesSheet()
		}
	}
}
