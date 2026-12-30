import CubeDeskData
import SwiftUI

struct PlayScreen: View {
	let timer: TimerModel
	@Environment(AppModel.self) private var model
	@Environment(\.verticalSizeClass) private var height
	@State private var session: RankedSession?
	@State private var overview: RankedOverview?
	@State private var error: String?

	var body: some View {
		NavigationStack {
			content
				.accessibilityHidden(session != nil)
				.background { Backdrop() }
				.navigationTitle("1v1")
				.navigationBarTitleDisplayMode(.large)
		}
		.fullScreenCover(isPresented: $session.isPresent()) {
			if let session {
				RankedArena(timer: timer, session: session, join: join) { self.session = nil }
					.background { TabBarFader(isHidden: true) }
			}
		}
	}

	@ViewBuilder private var content: some View {
		if model.account.isGuest {
			ScrollView { lobby }
				.defaultScrollAnchor(.bottom, for: .alignment)
				.scrollBounceBehavior(.basedOnSize)
		} else {
			ScrollView {
				VStack(spacing: Spacing.l) {
					if let error {
						Text(error)
							.font(.subheadline)
							.foregroundStyle(Palette.secondaryText)
						Button("Retry") { Task { await refresh() } }.buttonStyle(.outline)
					}
					if let overview {
						RankedOverviewView(overview: overview)
					} else if error == nil {
						ProgressView().padding(.top, Spacing.xl)
					}
				}
				.frame(maxWidth: 600)
				.padding(.horizontal, Spacing.margin)
				.padding(.vertical, Spacing.s)
				.frame(maxWidth: .infinity)
			}
			.safeAreaInset(edge: .bottom, spacing: 0) {
				lobby.background {
					VStack(spacing: 0) {
						LinearGradient(colors: [.clear, Palette.canvas], startPoint: .top, endPoint: .bottom)
							.frame(height: Spacing.xl)
						Palette.canvas
					}
					.padding(.top, -Spacing.l)
					.ignoresSafeArea(edges: .bottom)
					.allowsHitTesting(false)
				}
			}
			.refreshable { await refresh() }
			.task { await refresh() }
		}
	}

	private var lobby: some View {
		Group {
			if model.account.isGuest {
				guestLobby
			} else {
				playOnline
			}
		}
		.frame(maxWidth: 600)
		.padding(.horizontal, Spacing.margin)
		.padding(.vertical, Spacing.s)
		.frame(maxWidth: .infinity)
	}

	private var playOnline: some View {
		let compact = height == .compact
		return Button(action: join) {
			HStack(spacing: Spacing.m) {
				VStack(alignment: .leading, spacing: 5) {
					Text("Play online")
						.font(.title.weight(.heavy))
						.tracking(-0.7)
						.foregroundStyle(Color(hex: 0x14100A))
					Text("Same scramble. First to 3 wins.")
						.font(.subheadline.weight(.medium))
						.foregroundStyle(Color(hex: 0x4C3909))
				}
				.fixedSize(horizontal: false, vertical: true)
				.frame(maxWidth: .infinity, alignment: .leading)
				Image(systemName: "arrow.right")
					.font(.system(size: 22, weight: .bold))
					.foregroundStyle(Color(hex: 0xFFDA65))
					.frame(width: 54, height: 54)
					.background(Color(hex: 0x15130D), in: .circle)
					.accessibilityHidden(true)
			}
			.multilineTextAlignment(.leading)
			.padding(.leading, Spacing.margin)
			.padding(.trailing, 18)
			.padding(.vertical, compact ? Spacing.m : Spacing.l)
			.frame(minHeight: compact ? 80 : 112)
			.background(alignment: .trailing) {
				Image(decorative: "RankedFlag")
					.resizable()
					.frame(width: 140)
			}
			.background(Palette.yellow)
			.clipShape(.rect(cornerRadius: 20))
			.contentShape(.rect(cornerRadius: 20))
		}
		.buttonStyle(.plain)
		.accessibilityHint("Join a ranked 3×3 match")
	}

	private var guestLobby: some View {
		let compact = height == .compact
		let layout = compact
			? AnyLayout(HStackLayout(spacing: Spacing.l))
			: AnyLayout(VStackLayout(alignment: .leading, spacing: Spacing.l))
		return layout {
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
				Text("Log in to find an opponent, earn Elo and see your match history.")
					.foregroundStyle(Palette.secondaryText)
			}
			.frame(maxWidth: .infinity, alignment: .leading)
			VStack(spacing: Spacing.l) {
				Button("Log in to play") { model.accountStep = .logIn }.buttonStyle(.primary)
				Button("Create account") { model.accountStep = .signUp }.buttonStyle(.secondary)
			}
			.fixedSize(horizontal: compact, vertical: false)
		}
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
			timer.followSettings()
			session = try RankedSession(timer: timer)
		} catch {
			session = nil
			self.error = error.localizedDescription
		}
	}
}
