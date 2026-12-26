import SwiftUI

struct SettingsSections<Content: View>: View {
	@ViewBuilder let content: Content

	var body: some View {
		VStack(alignment: .leading, spacing: Spacing.xl) {
			Group(subviews: content) { sections in
				ForEach(sections) { section in
					if section.id != sections.first?.id { Hairline() }
					section
				}
			}
		}
	}
}
