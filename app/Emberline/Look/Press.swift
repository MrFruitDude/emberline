import SwiftUI

/// It gives way a little under the finger.
struct Press: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .scaleEffect(configuration.isPressed ? 0.965 : 1)
            .animation(Look.touch, value: configuration.isPressed)
    }
}

/// The one glossy action that a screen may have.
struct MainAction: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.body.weight(.medium))
            .foregroundStyle(.white)
            .multilineTextAlignment(.center)
            .padding(.horizontal, 28)
            .padding(.vertical, 8)
            .frame(maxWidth: 340, minHeight: 52)
            .background(.ember, in: .capsule)
            .overlay { Capsule().strokeBorder(.white.opacity(0.18)) }
            .shadow(color: .ember.opacity(0.24), radius: 8, y: 5)
            .scaleEffect(configuration.isPressed ? 0.965 : 1)
            .animation(Look.touch, value: configuration.isPressed)
    }
}
