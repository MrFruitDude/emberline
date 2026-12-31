import SwiftUI

/// A slider over a band of colours, for the white or the colour of a lamp.
struct ToneSlider: View {
    var name: String
    var range: ClosedRange<Double>
    var step: Double
    /// None while the lamp shows something else.
    var value: Double?
    var band: [Color]
    var change: (Double) -> Void

    @State private var mine: Double?
    @State private var held = false
    @State private var width: CGFloat = 1
    @State private var slow = Slow()

    var body: some View {
        RoundedRectangle(cornerRadius: 10)
            .fill(LinearGradient(colors: band, startPoint: .leading, endPoint: .trailing))
            .strokeBorder(.ring)
            .overlay(alignment: .leading) {
                if let now = mine ?? value {
                    Capsule().fill(.white)
                        .strokeBorder(.black.opacity(0.55), lineWidth: 1.5)
                        .frame(width: 12)
                        .padding(.vertical, 4)
                        .offset(x: 4 + (width - 20) * share(now))
                }
            }
            .frame(height: 44)
            .contentShape(.rect)
            .onGeometryChange(for: CGFloat.self) { $0.size.width } action: { width = $0 }
            .gesture(
                DragGesture(minimumDistance: 0)
                    .onChanged { touch in
                        held = true
                        set(range.lowerBound + (range.upperBound - range.lowerBound) * min(1, max(0, touch.location.x / width)))
                    }
                    .onEnded { _ in
                        held = false
                        slow.finish()
                    }
            )
            .onChange(of: value) { if !held { mine = nil } }
            .accessibilityElement()
            .accessibilityLabel(name)
            .accessibilityValue((mine ?? value).map { "\(Int($0))" } ?? "Not set")
            .accessibilityAdjustableAction { way in
                let now = mine ?? value ?? (range.lowerBound + range.upperBound) / 2
                set(min(range.upperBound, max(range.lowerBound, now + (way == .increment ? 5 : -5) * step)))
            }
    }

    private func share(_ n: Double) -> Double { (n - range.lowerBound) / (range.upperBound - range.lowerBound) }

    private func set(_ n: Double) {
        let next = (n / step).rounded() * step
        guard next != mine else { return }
        mine = next
        slow.call { change(next) }
    }
}
