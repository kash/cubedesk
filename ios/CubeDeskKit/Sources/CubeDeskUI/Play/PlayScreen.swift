import CubeDeskData
import SwiftUI

struct PlayScreen: View {
	let timer: TimerModel
	@Environment(\.dismiss) private var dismiss
	@Environment(AppModel.self) private var model
	@State private var accountStep: AccountStep?
	@State private var session: RankedSession?
	@State private var overview: RankedOverview?
	@State private var error: String?

	var body: some View {
		Group {
			if let session {
				RankedArena(timer: timer, session: session, join: join) { self.session = nil }
					.id(session.id)
			} else {
				NavigationStack {
					ScrollView {
						VStack(spacing: Spacing.l) {
							lobby
							if let error {
								Text(error)
									.font(.subheadline)
									.foregroundStyle(Palette.secondaryText)
								Button("Retry") { Task { await refresh() } }.buttonStyle(.outline)
							}
							if let overview {
								RankedOverviewView(overview: overview)
							} else if !model.account.isGuest, error == nil {
								ProgressView().padding(.top, Spacing.xl)
							}
						}
						.frame(maxWidth: 600)
						.padding(.horizontal, Spacing.margin)
						.padding(.vertical, Spacing.s)
						.frame(maxWidth: .infinity)
					}
					.background { Backdrop() }
					.navigationTitle("1v1")
					.navigationBarTitleDisplayMode(.large)
					.toolbar {
						ToolbarItem(placement: .topBarTrailing) {
							Button("Close", systemImage: "xmark") { dismiss() }
						}
					}
					.refreshable { await refresh() }
					.task(id: model.account.account?.id) { await refresh() }
				}
			}
		}
		.background { Backdrop() }
		.preferredColorScheme(.dark)
		.sheet(item: $accountStep) { AccountSheet(step: $0) }
		.onChange(of: model.account.account?.id) {
			session = nil
			overview = nil
			error = nil
		}
	}

	private var lobby: some View {
		VStack(alignment: .leading, spacing: Spacing.l) {
			HStack(spacing: Spacing.m) {
				PuzzleIconView(id: "333", look: .solved)
					.frame(width: 46, height: 46)
				VStack(alignment: .leading, spacing: Spacing.xs) {
					Text("Ranked 3×3").font(.title3.bold())
					Text("Same scramble. First to 3 wins.")
						.font(.subheadline)
						.foregroundStyle(Palette.secondaryText)
				}
			}
			if model.account.isGuest {
				Text("Log in to find an opponent, earn Elo and see your match history.")
					.foregroundStyle(Palette.secondaryText)
				Button("Log in to play") { accountStep = .logIn }.buttonStyle(.primary)
				Button("Create account") { accountStep = .signUp }.buttonStyle(.secondary)
			} else {
				Button("Join lobby", systemImage: "person.2.fill", action: join)
					.buttonStyle(.primary)
			}
		}
		.frame(maxWidth: .infinity, alignment: .leading)
		.padding(Spacing.l)
		.panel()
	}

	private func refresh() async {
		guard let id = model.account.account?.id else { return }
		error = nil
		do {
			let result = try await model.account.rankedOverview()
			guard !Task.isCancelled, id == model.account.account?.id else { return }
			overview = result
		} catch {
			if !Task.isCancelled, id == model.account.account?.id { self.error = error.localizedDescription }
		}
	}

	private func join() {
		do {
			session = try RankedSession(timer: timer)
		} catch {
			session = nil
			self.error = error.localizedDescription
		}
	}
}
