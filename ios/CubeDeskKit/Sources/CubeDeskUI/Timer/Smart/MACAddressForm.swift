import CubeDeskSmartCube
import SwiftUI

struct MACAddressForm: View {
	let submit: (MACAddress) -> Void
	let retry: () -> Void
	@State private var text = ""
	@State private var isTyping = false
	@FocusState private var isFocused: Bool

	var body: some View {
		VStack(spacing: Spacing.xl) {
			ConnectMessage(
				title: "One more thing",
				detail: "Your cube needs its MAC address to connect, and we couldn't read it. Turn a face to wake the cube, then try again."
			)
			if isTyping { entry } else { choices }
		}
		.animation(Motion.smooth, value: isTyping)
	}

	private var choices: some View {
		VStack(spacing: Spacing.s) {
			Button("Try again", action: retry).buttonStyle(.primary)
			Button("Enter the address") {
				isTyping = true
				isFocused = true
			}
			.buttonStyle(.quiet)
		}
	}

	private var entry: some View {
		VStack(spacing: Spacing.m) {
			TextField("AB:CD:EF:12:34:56", text: $text)
				.font(TimerFont.robotoMono.font(size: 20, weight: .medium, relativeTo: .title3))
				.multilineTextAlignment(.center)
				.textInputAutocapitalization(.characters)
				.autocorrectionDisabled()
				.keyboardType(.asciiCapable)
				.focused($isFocused)
				.frame(minHeight: ControlHeight.regular)
				.background(Palette.raised, in: .rect(cornerRadius: Radius.field, style: .continuous))
				.onChange(of: text) {
					let formatted = MACAddress.formatInput(text)
					if formatted != text { text = formatted }
				}
				.onSubmit(send)
				.accessibilityLabel("MAC address")
			Text("Look in your cube's own app, usually under device info or settings. We'll remember it.")
				.font(.footnote)
				.foregroundStyle(Palette.secondaryText)
				.multilineTextAlignment(.center)
			Button("Connect", action: send)
				.buttonStyle(.primary)
				.disabled(MACAddress(text) == nil)
		}
		.transition(.settle)
	}

	private func send() {
		if let address = MACAddress(text) { submit(address) }
	}
}
