import SwiftUI

/// A wide meter of segments, made for a finger: touch it anywhere and it follows.
struct LevelSlider: View {
    var name: String
    /// None while the lamp is off.
    var value: Double?
    var least = 0.0
    var fill: Color = .ink
    var height: CGFloat = 56
    /// Called while it moves, a few times a second, and once at the end.
    var change: (Double) -> Void

    @State private var mine: Double?
    @State private var held = false
    @State private var slow = Slow()

    private static let segments = 40

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack {
                Text(name)
                Spacer()
                Text((mine ?? value ?? 0) / 100, format: .percent.precision(.fractionLength(0)))
                    .monospacedDigit()
                    .foregroundStyle(.ink)
            }
            .font(.footnote.weight(.medium))
            .foregroundStyle(.quiet)
            Canvas { context, size in
                let gap = 3.0, wide = (size.width + gap) / Double(Self.segments)
                for i in 0..<Self.segments {
                    let box = CGRect(x: Double(i) * wide, y: 0, width: wide - gap, height: size.height)
                    context.fill(Path(box), with: .color(i < lit ? fill : .track))
                }
            }
            .frame(height: height)
            .clipShape(.rect(cornerRadius: 10))
            .contentShape(.rect)
            .onGeometryChange(for: CGFloat.self) { $0.size.width } action: { width = $0 }
            .gesture(drag)
        }
        .sensoryFeedback(.selection, trigger: lit) { _, _ in held }
        .onChange(of: value) { if !held { mine = nil } }
        .accessibilityElement()
        .accessibilityLabel(name)
        .accessibilityValue(Text((mine ?? value ?? 0) / 100, format: .percent.precision(.fractionLength(0))))
        .accessibilityAdjustableAction { way in
            let next = min(100, max(least, (mine ?? value ?? least) + (way == .increment ? 5 : -5)))
            mine = next
            change(next)
        }
    }

    @State private var width: CGFloat = 1

    /// Whole segments only: none without a value or at zero, and always one above that.
    private var lit: Int {
        guard let now = mine ?? value, now > 0 else { return 0 }
        return max(1, Int(((now - least) / (100 - least) * Double(Self.segments)).rounded()))
    }

    private var drag: some Gesture {
        DragGesture(minimumDistance: 0)
            .onChanged { touch in
                held = true
                let next = (least + (100 - least) * min(1, max(0, touch.location.x / width))).rounded()
                guard next != mine else { return }
                mine = next
                slow.call { change(next) }
            }
            .onEnded { _ in
                held = false
                slow.finish()
            }
    }
}
