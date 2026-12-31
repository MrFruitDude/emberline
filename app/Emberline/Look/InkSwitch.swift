import SwiftUI

/// A switch that shows what the home says, and asks for the other when it is touched.
struct InkSwitch: View {
    var name: String
    var on: Bool
    var change: (Bool) -> Void

    var body: some View {
        Toggle(name, isOn: Binding { on } set: { change($0) })
            .toggleStyle(InkToggle(bare: true))
            .sensoryFeedback(.impact(weight: .light), trigger: on)
    }
}
