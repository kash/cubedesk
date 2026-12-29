import CubeDeskData
import SwiftUI

struct AccountSheet: View {
	let step: AccountStep
	var usesRememberedAccount = true
	var onFinish: (AccountResult) -> Void = { _ in }
	@Environment(AppModel.self) private var model

	var body: some View {
		AccountSheetContent(
			flow: AccountSheetFlow(account: WelcomeAccount(store: model.account), step: step),
			rememberedEmail: usesRememberedAccount ? model.account.remembered?.email : nil,
			onFinish: onFinish
		)
		.modifier(GuestImportPrompt(account: model.account))
	}
}

private struct AccountSheetContent: View {
	@State private var flow: AccountSheetFlow
	@State private var draft: AccountDraft
	private let rememberedEmail: String?
	let onFinish: (AccountResult) -> Void
	@Environment(\.dismiss) private var dismiss

	init(flow: AccountSheetFlow, rememberedEmail: String?, onFinish: @escaping (AccountResult) -> Void) {
		self.onFinish = onFinish
		self.rememberedEmail = rememberedEmail
		_flow = State(initialValue: flow)
		let draft = AccountDraft()
		draft.email = rememberedEmail ?? ""
		_draft = State(initialValue: draft)
	}

	var body: some View {
		NavigationStack {
			GeometryReader { proxy in
				ScrollView {
					VStack(spacing: Spacing.xl + Spacing.s) {
						Lockup()
							.fill(Palette.text)
							.aspectRatio(Lockup.aspectRatio, contentMode: .fit)
							.frame(height: 22)
							.accessibilityLabel("CubeDesk")
						ZStack(alignment: .top) { form }
					}
					.frame(maxWidth: 420)
					.padding(.horizontal, Spacing.xl + Spacing.xs)
					.padding(.bottom, ControlHeight.compact)
					.frame(maxWidth: .infinity, minHeight: proxy.size.height)
				}
				.scrollBounceBehavior(.basedOnSize)
				.scrollDismissesKeyboard(.interactively)
			}
			.background {
				Backdrop()
				DotField()
			}
			.navigationBarTitleDisplayMode(.inline)
			.toolbar {
				if flow.canGoBack {
					ToolbarItem(placement: .topBarLeading) {
						Button("Back", systemImage: "chevron.left") { flow.goBack() }
					}
				}
				ToolbarItem(placement: .topBarTrailing) {
					Button("Close", systemImage: "xmark") { dismiss() }.disabled(flow.isBusy)
				}
			}
		}
		.interactiveDismissDisabled(flow.isBusy)
		.presentationBackground(Palette.canvas)
		.presentationDragIndicator(.visible)
		.preferredColorScheme(.dark)
		.onChange(of: flow.result) {
			guard let result = flow.result else { return }
			onFinish(result)
			dismiss()
		}
	}

	@ViewBuilder
	private var form: some View {
		switch flow.step {
		case .signUp: SignUpForm(director: flow, draft: draft).transition(.settle)
		case .logIn: LogInForm(director: flow, draft: draft, rememberedEmail: rememberedEmail).transition(.settle)
		case .resetEmail: ResetEmailForm(director: flow, draft: draft).transition(.settle)
		case .resetCode: ResetCodeForm(director: flow, draft: draft).transition(.settle)
		case .resetPassword: ResetPasswordForm(director: flow, draft: draft).transition(.settle)
		}
	}
}
