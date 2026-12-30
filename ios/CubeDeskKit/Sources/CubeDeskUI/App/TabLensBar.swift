import Metal
import UIKit

struct TabLensItem {
	let title: String
	let outline: UIImage
	let filled: UIImage
}

final class TabLensBar: UIView {
	static let pill = UIColor(white: 1, alpha: TabLensRenderer.pillAlpha)
	static let inactive = UIColor(white: TabLensRenderer.inactiveWhite, alpha: 1)

	var onSelect: ((Int) -> Void)?
	var animates = true {
		didSet {
			guard animates != oldValue else { return }
			renderer?.update { $0.animates = animates }
		}
	}

	var usesGlass = true {
		didSet {
			guard usesGlass != oldValue else { return }
			renderer?.update { $0.usesGlass = usesGlass }
		}
	}

	private let items: [TabLensItem]
	private(set) var selectedIndex: Int
	private let renderer = TabLensRenderer()
	private var buttons: [TabLensButton] = []
	private var laidOutSize = CGSize.zero
	private var laidOutScale: CGFloat = 0
	private var touch: UITouch?
	private var liftedAt: CFTimeInterval = 0

	init(items: [TabLensItem], selectedIndex: Int) {
		self.items = items
		self.selectedIndex = selectedIndex
		super.init(frame: .zero)
		isMultipleTouchEnabled = false
		if let renderer { layer.addSublayer(renderer.layer) }
		for (index, item) in items.enumerated() {
			let button = TabLensButton(frame: .zero)
			button.contentMode = .center
			button.isAccessibilityElement = true
			button.accessibilityLabel = item.title
			button.activate = { [weak self] in self?.commit(index) }
			addSubview(button)
			buttons.append(button)
		}
		accessibilityTraits = .tabBar
		accessibilityElements = buttons
		updateButtons()
		registerForTraitChanges([UITraitDisplayScale.self]) { (bar: TabLensBar, _) in bar.setNeedsLayout() }
		NotificationCenter.default.addObserver(
			self, selector: #selector(redraw), name: UIApplication.didBecomeActiveNotification, object: nil
		)
	}

	@available(*, unavailable)
	required init?(coder: NSCoder) {
		fatalError("init(coder:) has not been implemented")
	}

	override func didMoveToWindow() {
		super.didMoveToWindow()
		guard window != nil else { return }
		redraw()
		DispatchQueue.main.async { [weak self] in self?.redraw() }
	}

	override func layoutSubviews() {
		super.layoutSubviews()
		let scale = traitCollection.displayScale
		guard bounds.width > 0, bounds.size != laidOutSize || scale != laidOutScale else { return }
		laidOutSize = bounds.size
		laidOutScale = scale
		for (index, button) in buttons.enumerated() {
			button.frame = CGRect(x: CGFloat(slot(index)) * step, y: 0, width: step, height: bounds.height)
		}
		guard let renderer else { return }
		let outline = rasterize(items.map(\.outline), scale: scale, device: renderer.device)
		let filled = rasterize(items.map(\.filled), scale: scale, device: renderer.device)
		let size = bounds.size
		let target = center(of: selectedIndex)
		let count = items.count
		CATransaction.begin()
		CATransaction.setDisableActions(true)
		renderer.layer.frame = bounds.insetBy(dx: -TabLensRenderer.outset, dy: -TabLensRenderer.outset)
		renderer.layer.contentsScale = scale
		CATransaction.commit()
		renderer.update {
			$0.size = size
			$0.scale = scale
			$0.outline = outline
			$0.filled = filled
			$0.target = target
			$0.count = count
			$0.snap += 1
		}
		renderer.render()
	}

	func setSelectedIndex(_ index: Int) {
		guard index != selectedIndex, items.indices.contains(index) else { return }
		selectedIndex = index
		updateButtons()
		guard touch == nil, laidOutSize != .zero else { return }
		let target = center(of: index)
		renderer?.update {
			$0.target = target
			$0.duration = 0.34
			$0.bounce = 0.12
		}
	}

	private var step: CGFloat {
		bounds.width / CGFloat(max(1, items.count))
	}

	private func slot(_ index: Int) -> Int {
		effectiveUserInterfaceLayoutDirection == .rightToLeft ? items.count - 1 - index : index
	}

	private func center(of index: Int) -> CGFloat {
		(CGFloat(slot(index)) + 0.5) * step
	}

	private func index(at x: CGFloat) -> Int {
		slot(min(max(Int(x / step), 0), items.count - 1))
	}

	private func updateButtons() {
		for (index, button) in buttons.enumerated() {
			let isSelected = index == selectedIndex
			button.accessibilityTraits = isSelected ? [.button, .selected] : .button
			guard renderer == nil else { continue }
			button.image = isSelected ? items[index].filled : items[index].outline
			button.tintColor = isSelected ? .white : Self.inactive
		}
	}

	private func rasterize(_ images: [UIImage], scale: CGFloat, device: MTLDevice) -> MTLTexture? {
		let width = Int((bounds.width * scale).rounded())
		let height = Int((bounds.height * scale).rounded())
		guard width > 0, height > 0,
			let context = CGContext(
				data: nil, width: width, height: height, bitsPerComponent: 8, bytesPerRow: 0,
				space: CGColorSpaceCreateDeviceGray(), bitmapInfo: CGImageAlphaInfo.none.rawValue
			)
		else { return nil }
		context.setFillColor(gray: 0, alpha: 1)
		context.fill(CGRect(x: 0, y: 0, width: width, height: height))
		context.translateBy(x: 0, y: CGFloat(height))
		context.scaleBy(x: scale, y: -scale)
		UIGraphicsPushContext(context)
		for (index, image) in images.enumerated() {
			let x = ((center(of: index) - image.size.width / 2) * scale).rounded() / scale
			let y = ((bounds.midY - image.size.height / 2) * scale).rounded() / scale
			image.withTintColor(.white, renderingMode: .alwaysOriginal).draw(at: CGPoint(x: x, y: y))
		}
		UIGraphicsPopContext()
		let descriptor = MTLTextureDescriptor.texture2DDescriptor(
			pixelFormat: .r8Unorm, width: width, height: height, mipmapped: false
		)
		guard let data = context.data, let texture = device.makeTexture(descriptor: descriptor) else { return nil }
		texture.replace(
			region: MTLRegionMake2D(0, 0, width, height), mipmapLevel: 0, withBytes: data, bytesPerRow: context.bytesPerRow
		)
		return texture
	}

	@objc private func redraw() {
		renderer?.render()
	}

	private func follow(_ touch: UITouch, duration: Double, lifts: Bool = false) {
		let x = min(max(touch.location(in: self).x, step / 2), bounds.width - step / 2)
		renderer?.update {
			$0.target = x
			$0.duration = duration
			$0.bounce = 0
			if lifts { $0.liftUntil = .infinity }
		}
	}

	override func touchesBegan(_ touches: Set<UITouch>, with event: UIEvent?) {
		guard touch == nil, let first = touches.first else { return }
		touch = first
		guard animates else { return }
		liftedAt = CACurrentMediaTime()
		follow(first, duration: 0.26, lifts: true)
	}

	override func touchesMoved(_ touches: Set<UITouch>, with event: UIEvent?) {
		guard let touch, touches.contains(touch), animates else { return }
		follow(touch, duration: 0.14)
	}

	override func touchesEnded(_ touches: Set<UITouch>, with event: UIEvent?) {
		guard let touch, touches.contains(touch) else { return }
		let point = touch.location(in: self)
		let isInside = bounds.insetBy(dx: -20, dy: -24).contains(point)
		commit(isInside ? index(at: point.x) : selectedIndex)
	}

	override func touchesCancelled(_ touches: Set<UITouch>, with event: UIEvent?) {
		guard let touch, touches.contains(touch) else { return }
		commit(selectedIndex)
	}

	private func commit(_ index: Int) {
		touch = nil
		let hasChanged = index != selectedIndex
		selectedIndex = index
		updateButtons()
		if let renderer {
			let target = center(of: index)
			let now = CACurrentMediaTime()
			let release = abs(target - renderer.position) > 6 ? max(now, liftedAt + 0.2) : now
			renderer.update {
				$0.target = target
				$0.duration = 0.3
				$0.bounce = 0.14
				$0.liftUntil = release
			}
		}
		guard hasChanged else { return }
		onSelect?(index)
	}
}

private final class TabLensButton: UIImageView {
	var activate: (() -> Void)?

	override func accessibilityActivate() -> Bool {
		activate?()
		return true
	}
}
