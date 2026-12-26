import CubeDeskData
import SwiftUI

struct Avatar: View {
	let account: Account

	var body: some View {
		Monogram(name: account.username)
			.overlay {
				if let url = account.avatarURL {
					AsyncImage(url: url) { image in
						image.resizable().scaledToFill()
					} placeholder: {
						Color.clear
					}
					.clipShape(.circle)
					.overlay { Circle().strokeBorder(Palette.border, lineWidth: 1) }
				}
			}
			.accessibilityHidden(true)
	}
}
