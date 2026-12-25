import SwiftUI

struct AccountSheet: View {
	let step: AccountStep
	@Environment(AppModel.self) private var model

	init(step: AccountStep = .signUp) {
		self.step = step
	}

	var body: some View {
		AccountSheetContent(
			flow: AccountSheetFlow(account: WelcomeAccount(store: model.account), step: step),
			email: model.account.account?.email ?? ""
		)
	}
}

private struct AccountSheetContent: View {
	@State private var flow: AccountSheetFlow
	@State private var draft: AccountDraft
	private let isReturning: Bool
	@Environment(\.dismiss) private var dismiss
	@Environment(\.verticalSizeClass) private var verticalSizeClass

	init(flow: AccountSheetFlow, email: String) {
		isReturning = !email.isEmpty
		_flow = State(initialValue: flow)
		let draft = AccountDraft()
		draft.email = email
		_draft = State(initialValue: draft)
	}

	var body: some View {
		NavigationStack {
			ScrollView {
				ZStack(alignment: .top) { form }
					.padding(Spacing.xl)
					.frame(maxWidth: 480)
					.frame(maxWidth: .infinity)
			}
			.scrollBounceBehavior(.basedOnSize)
			.scrollDismissesKeyboard(.interactively)
			.background(Palette.canvas)
			.overlay(alignment: .topLeading) {
				if isCompact {
					leaveButton
						.labelStyle(.iconOnly)
						.font(.body.weight(.semibold))
						.foregroundStyle(Palette.text)
						.frame(width: ControlHeight.compact, height: ControlHeight.compact)
						.contentShape(.rect)
						.buttonStyle(.plain)
						.glass(in: .circle, isInteractive: true)
						.padding(.top, Spacing.l)
				}
			}
			.inlineTitle("")
			.toolbar {
				ToolbarItem(placement: .cancellationAction) { leaveButton }
			}
			#if os(iOS)
			.toolbarVisibility(isCompact ? .hidden : .automatic, for: .navigationBar)
			#endif
		}
		.interactiveDismissDisabled(flow.isBusy)
		.preferredColorScheme(.dark)
		.onChange(of: flow.isFinished) { dismiss() }
	}

	private var isCompact: Bool { verticalSizeClass == .compact }

	@ViewBuilder
	private var leaveButton: some View {
		if flow.canGoBack {
			Button("Back", systemImage: "chevron.left") { flow.goBack() }
		} else {
			Button("Close", systemImage: "xmark") { dismiss() }
		}
	}

	@ViewBuilder
	private var form: some View {
		switch flow.step {
		case .options, .signUp: SignUpForm(director: flow, draft: draft).transition(.settle)
		case .logIn: LogInForm(director: flow, draft: draft, startsAtPassword: isReturning).transition(.settle)
		case .resetEmail: ResetEmailForm(director: flow, draft: draft).transition(.settle)
		case .resetCode: ResetCodeForm(director: flow, draft: draft).transition(.settle)
		case .resetPassword: ResetPasswordForm(director: flow, draft: draft).transition(.settle)
		}
	}
}
