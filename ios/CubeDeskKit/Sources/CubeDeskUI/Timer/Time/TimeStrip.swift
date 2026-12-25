import CubeDeskCore
import SwiftUI

struct TimeStrip: UIViewRepresentable {
	enum Content: Equatable {
		case text(String)
		case running(since: ContinuousClock.Instant, decimals: Int)
	}

	let content: Content
	let font: TimerFont
	let color: Color
	var maximumSize: CGFloat = 104
	var template = TimeStrip.shortestTime
	var renderScale: CGFloat = 1

	static let shortestTime = "00.00"

	func makeUIView(context: Context) -> TimeStripView {
		TimeStripView()
	}

	func updateUIView(_ view: TimeStripView, context: Context) {
		view.shortestTemplate = template
		view.renderScale = renderScale
		view.update(content: content, font: font, tint: color, maximumSize: maximumSize)
	}

	static func dismantleUIView(_ view: TimeStripView, coordinator: ()) {
		view.stop()
	}
}

final class TimeStripView: UIView {
	var shortestTemplate = TimeStrip.shortestTime
	var renderScale: CGFloat = 1
	private var content = TimeStrip.Content.text("")
	private var timerFont = TimerFont.cubeDesk
	private var tint = Color.white
	private var color = UIColor.white
	private var maximumSize: CGFloat = 104
	private var glyphs: DigitGlyphs?
	private var template = ""
	private var templateBounds = CGSize.zero
	private var characters: [CALayer] = []
	private var shownText = ""
	private var shownColor: UIColor?
	private var clock: FrameClock?

	override init(frame: CGRect) {
		super.init(frame: frame)
		isUserInteractionEnabled = false
		isAccessibilityElement = false
	}

	required init?(coder: NSCoder) {
		nil
	}

	func update(content: TimeStrip.Content, font: TimerFont, tint: Color, maximumSize: CGFloat) {
		if font != timerFont || maximumSize != self.maximumSize {
			timerFont = font
			self.maximumSize = maximumSize
			glyphs = nil
			template = ""
		}
		if tint != self.tint {
			self.tint = tint
			color = UIColor(tint)
		}
		self.content = content
		updateClock()
		render()
	}

	func stop() {
		clock?.stop()
		clock = nil
	}

	override func layoutSubviews() {
		super.layoutSubviews()
		render()
	}

	override func didMoveToWindow() {
		super.didMoveToWindow()
		updateClock()
	}

	private func updateClock() {
		guard case .running = content, window != nil else { return stop() }
		if clock == nil { clock = FrameClock { [weak self] _ in self?.render() } }
		clock?.start()
	}

	private var text: String {
		switch content {
		case .text(let text):
			return text
		case .running(let start, let decimals):
			let elapsed = start.duration(to: .now).components
			let seconds = Double(elapsed.seconds) + Double(elapsed.attoseconds) / 1e18
			return TimeFormat.string(max(seconds, 0), decimals: decimals)
		}
	}

	private func render() {
		guard bounds.width > 0, bounds.height > 0 else { return }
		let text = text
		let resized = fit(text)
		if !resized, text == shownText, color == shownColor { return }
		guard let glyphs else { return }

		CATransaction.begin()
		CATransaction.setDisableActions(true)
		defer { CATransaction.commit() }

		let previous = Array(shownText)
		let keepsLook = !resized && color == shownColor && previous.count == text.count
		var x = (bounds.width - glyphs.width(of: text)) / 2
		let top = bounds.midY + glyphs.font.capHeight / 2 - glyphs.font.ascender
		for (index, character) in text.enumerated() {
			let layer = layer(at: index)
			let width = glyphs.width(of: character)
			if !keepsLook || previous[index] != character {
				layer.contents = glyphs.glyph(character, color: color).image
			}
			let frame = CGRect(
				x: x - glyphs.overhang, y: top, width: width + glyphs.overhang * 2, height: glyphs.height
			)
			if layer.frame != frame { layer.frame = frame }
			layer.isHidden = false
			x += width
		}
		for layer in characters.dropFirst(text.count) { layer.isHidden = true }
		shownText = text
		shownColor = color
	}

	private func layer(at index: Int) -> CALayer {
		while characters.count <= index {
			let layer = CALayer()
			layer.contentsScale = traitCollection.displayScale
			self.layer.addSublayer(layer)
			characters.append(layer)
		}
		return characters[index]
	}

	private func fit(_ text: String) -> Bool {
		let digits = String(text.map { $0.isNumber ? "0" : $0 })
		let isShort = digits.count <= shortestTemplate.count && digits.allSatisfy { !$0.isLetter }
		let template = isShort ? shortestTemplate : digits
		if template == self.template, templateBounds == bounds.size, glyphs != nil { return false }
		self.template = template
		templateBounds = bounds.size

		let probe = DigitGlyphs(font: timerFont.uiFont(size: 100), scale: 1)
		let widthLimit = bounds.width / max(probe.width(of: template), 1) * 100
		let heightLimit = bounds.height / max(probe.font.capHeight * 1.08, 1) * 100
		let size = min(maximumSize, widthLimit, heightLimit).rounded(.down)
		if let glyphs, glyphs.font.pointSize == size { return true }
		glyphs = DigitGlyphs(font: timerFont.uiFont(size: max(size, 12)), scale: traitCollection.displayScale * renderScale)
		return true
	}
}
