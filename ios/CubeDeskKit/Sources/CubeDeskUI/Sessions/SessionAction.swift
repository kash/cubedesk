import CubeDeskCore
import SwiftUI

enum SessionAction {
	case rename(Session)
	case merge(Session)
	case confirmMerge(Session, into: Session)
	case delete(Session)
}

struct SessionMenu: View {
	let session: Session
	@Binding var action: SessionAction?
	let dismiss: DismissAction
	@Environment(AppModel.self) private var model

	var body: some View {
		if model.library.currentSession?.id != session.id {
			Button("Use for new solves", systemImage: "timer") {
				Haptics.shared.succeed()
				withAnimation(Motion.snappy) { model.library.switchSession(to: session.id) }
			}
		}
		Button("Show stats", systemImage: "chart.bar") {
			dismiss()
			model.showStats(for: SolveFilter(sessionID: session.id))
		}
		Button("Rename", systemImage: "pencil") { action = .rename(session) }
		if model.library.sessions.count > 1 {
			Button("Merge into another", systemImage: "arrow.triangle.merge") { action = .merge(session) }
		}
		Button("Delete session", systemImage: "trash", role: .destructive) { action = .delete(session) }
	}
}

extension View {
	func sessionActions(_ action: Binding<SessionAction?>) -> some View {
		modifier(SessionActionPresenter(action: action))
	}
}

private struct SessionActionPresenter: ViewModifier {
	private static let nameLimit = 200

	@Binding var action: SessionAction?
	@Environment(AppModel.self) private var model
	@State private var name = ""

	func body(content: Content) -> some View {
		content
			.onChange(of: renamed?.id) { name = renamed?.name ?? "" }
			.alert("Rename session", isPresented: isPresented { renamed != nil }, presenting: renamed) { session in
				TextField("Session name", text: $name)
				Button("Cancel", role: .cancel) {}
				Button("Save") { rename(session) }
			}
			.sheet(isPresented: isPresented { merged != nil }) {
				if let merged {
					SessionPickerSheet(
						selection: nil, title: "Merge into", excludedID: merged.id, canCreate: false
					) { target in
						Task { action = .confirmMerge(merged, into: target) }
					}
				}
			}
			.alert(mergeTitle, isPresented: isPresented { merge != nil }, presenting: merge) { merge in
				Button("Cancel", role: .cancel) {}
				Button("Merge sessions", role: .destructive) {
					withAnimation { model.library.mergeSession(merge.source.id, into: merge.target.id) }
				}
			} message: { merge in
				Text(
					"\(solveCount(merge.source)) will move to \(merge.target.name), "
						+ "and \(merge.source.name) will be deleted."
				)
			}
			.alert(
				"Delete \(deleted?.name ?? "session")?", isPresented: isPresented { deleted != nil }, presenting: deleted
			) { session in
				Button("Cancel", role: .cancel) {}
				Button("Delete session", role: .destructive) {
					withAnimation { model.library.deleteSession(session.id) }
				}
			} message: { session in
				Text(
					count(session) == 0
						? "This session has no solves." : "This also deletes \(solveCount(session)). It can't be undone."
				)
			}
	}

	private var renamed: Session? {
		if case .rename(let session) = action { session } else { nil }
	}

	private var merged: Session? {
		if case .merge(let session) = action { session } else { nil }
	}

	private var merge: (source: Session, target: Session)? {
		if case .confirmMerge(let source, let target) = action { (source, target) } else { nil }
	}

	private var deleted: Session? {
		if case .delete(let session) = action { session } else { nil }
	}

	private var mergeTitle: String {
		merge.map { "Merge \($0.source.name) into \($0.target.name)?" } ?? "Merge sessions?"
	}

	private func isPresented(_ isActive: @escaping @MainActor () -> Bool) -> Binding<Bool> {
		Binding { isActive() } set: { if !$0, isActive() { action = nil } }
	}

	private func rename(_ session: Session) {
		let name = String(name.trimmingCharacters(in: .whitespacesAndNewlines).prefix(Self.nameLimit))
		if !name.isEmpty, name != session.name { model.library.renameSession(session.id, to: name) }
	}

	private func count(_ session: Session) -> Int {
		model.library.count(SolveFilter(sessionID: session.id, fromTimerOnly: false))
	}

	private func solveCount(_ session: Session) -> String {
		CountText.solves(count(session))
	}
}
