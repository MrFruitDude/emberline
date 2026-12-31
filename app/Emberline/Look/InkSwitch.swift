import SwiftUI

/// A switch in ink, as on the page. It is a real toggle for VoiceOver and for a finger that slides.
struct InkSwitch: View {
    var name: String
    var on: Bool
    var change: (Bool) -> Void

    @State private var shown = false

    var body: some View {
        Toggle(name, isOn: $shown)
            .labelsHidden()
            .tint(.ink)
            .onAppear { shown = on }
            .onChange(of: on) { shown = on }
            .onChange(of: shown) { if shown != on { change(shown) } }
            .sensoryFeedback(.impact(weight: .light), trigger: shown)
    }
}
