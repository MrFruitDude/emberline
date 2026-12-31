import SwiftUI

/// A picture of something in the home, and its own light as a second layer.
struct ThingPicture: View {
    var kind: String
    /// How strongly it glows, from 0 to 1.
    var light: Double
    var colour: Color?
    var width: CGFloat

    @Environment(\.colorScheme) private var scheme
    @Environment(\.displayScale) private var scale
    @Environment(\.accessibilityReduceMotion) private var still

    var body: some View {
        let theme = Pictures.theme(scheme)
        ZStack {
            layer("\(kind)-\(theme)")
            if kind == "lamp" {
                RadialGradient(
                    colors: [colour.map { $0.mix(with: .white, by: 0.72, in: .device) } ?? .white, colour ?? .white],
                    center: UnitPoint(x: 0.5, y: 0.36), startRadius: 0, endRadius: width * 0.34
                )
                .mask { layer("lamp-\(theme)-light") }
                .opacity(light)
            } else {
                layer("\(kind)-\(theme)-glow")
                    .blendMode(.plusLighter)
                    .opacity(light)
            }
        }
        .frame(width: width, height: width)
        .animation(still ? nil : Look.light, value: light)
        .animation(still ? nil : Look.light, value: colour)
        .accessibilityHidden(true)
    }

    @ViewBuilder
    private func layer(_ name: String) -> some View {
        if let image = Pictures.image(name, size: Int(width * scale)) {
            Image(decorative: image, scale: scale).resizable()
        }
    }
}
