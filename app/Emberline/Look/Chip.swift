import SwiftUI

/// One of several choices in a row that scrolls sideways.
struct Chip: View {
    var name: String
    var on: Bool
    var action: () -> Void

    var body: some View {
        Button(name, action: action)
            .buttonStyle(ChipStyle(on: on))
            .accessibilityAddTraits(on ? .isSelected : [])
    }
}

private struct ChipStyle: ButtonStyle {
    var on: Bool

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.subheadline.weight(.medium))
            .padding(.horizontal, 16)
            .frame(minHeight: 44)
            .foregroundStyle(on ? .ground : .ink)
            .background(on ? .ink : .card, in: .capsule)
            .overlay { if !on { Capsule().strokeBorder(.ring) } }
            .scaleEffect(configuration.isPressed ? 0.965 : 1)
            .animation(Look.touch, value: configuration.isPressed)
    }
}

/// Chips that scroll out under the edge of the screen.
struct ChipRow<Content: View>: View {
    var label: String
    @ViewBuilder var content: Content

    var body: some View {
        ScrollView(.horizontal) {
            HStack(spacing: 8) { content }.padding(.horizontal, Look.edge)
        }
        .scrollIndicators(.hidden)
        .padding(.horizontal, -Look.edge)
        .accessibilityElement(children: .contain)
        .accessibilityLabel(label)
    }
}
