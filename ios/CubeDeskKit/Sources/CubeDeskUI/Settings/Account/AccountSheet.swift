import CubeDeskData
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
			remembered: model.account.remembered
		)
	}
}

private struct AccountSheetContent: View {
	@State private var flow: AccountSheetFlow
	@State private var draft: AccountDraft
	private let remembered: Account?
	@Environment(\.dismiss) private var dismiss

	init(flow: AccountSheetFlow, remembered: Account?) {
		self.remembered = remembered
		_flow = State(initialValue: flow)
		let draft = AccountDraft()
		draft.email = remembered?.email ?? ""
		_draft = State(initialValue: draft)
	}

	var body: some View {
		ScrollView {
			ZStack(alignment: .top) { form }
				.frame(maxWidth: 480)
				.frame(maxWidth: .infinity)
				.padding(.horizontal, Spacing.margin)
				.padding(.vertical, Spacing.s)
		}
		.scrollBounceBehavior(.basedOnSize)
		.scrollDismissesKeyboard(.interactively)
		.screenHeader {
			HStack {
				if flow.canGoBack {
					IconButton("Back", systemImage: "chevron.left") { flow.goBack() }.transition(.opacity)
				}
				Spacer()
			}
			.frame(height: ControlHeight.compact)
			.padding(.top, Spacing.m)
		}
		.interactiveDismissDisabled(flow.isBusy)
		.presentationDragIndicator(.visible)
		.preferredColorScheme(.dark)
		.onChange(of: flow.isFinished) { dismiss() }
	}

	@ViewBuilder
	private var form: some View {
		switch flow.step {
		case .options, .signUp: SignUpForm(director: flow, draft: draft).transition(.settle)
		case .logIn: LogInForm(director: flow, draft: draft, remembered: remembered).transition(.settle)
		case .resetEmail: ResetEmailForm(director: flow, draft: draft).transition(.settle)
		case .resetCode: ResetCodeForm(director: flow, draft: draft).transition(.settle)
		case .resetPassword: ResetPasswordForm(director: flow, draft: draft).transition(.settle)
		}
	}
}
