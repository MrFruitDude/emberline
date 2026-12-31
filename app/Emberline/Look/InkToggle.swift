import SwiftUI

/// The page's switch: ink when it is on, with a knob of the ground it lies on. The system's own has a white
/// knob, which nobody sees on white ink in the dark.
struct InkToggle: ToggleStyle {
    /// Only the switch, for rows that have their name elsewhere. VoiceOver still reads the name.
    var bare = false

    @Environment(\.isEnabled) private var enabled

    func makeBody(configuration: Configuration) -> some View {
        Button { configuration.isOn.toggle() } label: {
            HStack {
                if !bare {
                    configuration.label
                    Spacer(minLength: 12)
                }
                Capsule()
                    .fill(configuration.isOn ? Color.ink : .rest)
                    .frame(width: 50, height: 30)
                    .overlay(alignment: configuration.isOn ? .trailing : .leading) {
                        Circle()
                            .fill(configuration.isOn ? Color.ground : .white)
                            .shadow(color: .black.opacity(0.18), radius: 1.5, y: 1)
                            .padding(3)
                    }
                    .opacity(enabled ? 1 : 0.45)
                    .frame(minWidth: 50, minHeight: 44)
            }
            .contentShape(.rect)
            .animation(Look.touch, value: configuration.isOn)
        }
        .buttonStyle(.plain)
        .accessibilityRepresentation { Toggle(isOn: configuration.$isOn) { configuration.label } }
    }
}
