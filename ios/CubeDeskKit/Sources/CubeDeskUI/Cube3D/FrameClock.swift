import QuartzCore
#if os(macOS)
import AppKit
#endif

@MainActor
final class FrameClock: NSObject {
	private let onFrame: @MainActor (TimeInterval) -> Void
	private var link: CADisplayLink?
	private var lastTimestamp: CFTimeInterval?

	init(onFrame: @escaping @MainActor (TimeInterval) -> Void) {
		self.onFrame = onFrame
	}

	var isRunning: Bool {
		link != nil
	}

	func start() {
		guard link == nil else { return }
		lastTimestamp = nil
		#if os(macOS)
		link = NSScreen.main?.displayLink(target: self, selector: #selector(tick))
		#else
		link = CADisplayLink(target: self, selector: #selector(tick))
		#endif
		link?.preferredFrameRateRange = CAFrameRateRange(minimum: 60, maximum: 120, preferred: 120)
		link?.add(to: .main, forMode: .common)
	}

	func stop() {
		link?.invalidate()
		link = nil
	}

	@objc private func tick(_ link: CADisplayLink) {
		let elapsed = lastTimestamp.map { link.targetTimestamp - $0 } ?? 1 / 120
		lastTimestamp = link.targetTimestamp
		onFrame(min(max(elapsed, 0), 1 / 20))
	}
}
