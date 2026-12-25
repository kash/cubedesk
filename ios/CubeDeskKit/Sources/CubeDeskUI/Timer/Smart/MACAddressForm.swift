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
				title: isTyping ? "Enter the MAC address" : "Your cube didn't answer",
				detail: isTyping
					? "It's in your cube's own app, usually under device info. You only do this once."
					: "We need its MAC address and couldn't read it. Turn a face to wake the cube, then try again."
			)
			if isTyping { entry } else { choices }
		}
		.animation(Motion.fade, value: isTyping)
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
				.font(.system(.title3, weight: .medium).monospacedDigit())
				.foregroundStyle(Palette.text)
				.tint(Palette.white)
				.multilineTextAlignment(.center)
				.textInputAutocapitalization(.characters)
				.autocorrectionDisabled()
				.keyboardType(.asciiCapable)
				.focused($isFocused)
				.frame(minHeight: ControlHeight.regular)
				.outlined(radius: Radius.field, color: isFocused ? Palette.white.opacity(0.55) : Palette.border)
				.onChange(of: text) {
					let formatted = MACAddress.formatInput(text)
					if formatted != text { text = formatted }
				}
				.onSubmit(send)
				.accessibilityLabel("MAC address")
			Button("Connect", action: send)
				.buttonStyle(.primary)
				.disabled(MACAddress(text) == nil)
		}
		.transition(.opacity)
	}

	private func send() {
		if let address = MACAddress(text) { submit(address) }
	}
}
