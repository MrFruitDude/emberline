import SwiftUI

struct ThermostatCard: View {
    var card: Face.ThermostatCard
    var ask: (Face.Order) -> Void

    @State private var want: Double?

    var body: some View {
        let heater = card.thermostat
        CardFrame(title: heater.name, about: card.about, tone: heater.now == nil ? .down : heater.heating ? .up : .rest) {
            ThingPicture(kind: "thermostat", light: heater.heating ? 1 : 0, width: 270)
                .overlay {
                    Text(card.face)
                        .font(.system(size: 29, weight: .semibold))
                        .tracking(-1)
                        .foregroundStyle(Color(hex: "#f7f4f0"))
                        .offset(y: -31)
                        .accessibilityLabel("Now \(card.face)")
                }
        } controls: {
            if let goal = want ?? heater.goal {
                HStack {
                    step("Lower", "minus", goal - 0.5, goal > 5)
                    Text("\(goal, format: .number.precision(.fractionLength(0...1)))°")
                        .font(.system(size: 52, weight: .medium))
                        .tracking(-2)
                        .monospacedDigit()
                        .foregroundStyle(.ink)
                        .contentTransition(.numericText(value: goal))
                        .frame(maxWidth: .infinity)
                        .accessibilityLabel("Temperature to set")
                        .accessibilityValue("\(goal.formatted())°")
                    step("Raise", "plus", goal + 0.5, goal < 30)
                }
                Button("Set to \(goal, format: .number.precision(.fractionLength(0...1)))°") {
                    ask(.init(order: "heat", id: heater.id, number: goal))
                    want = nil
                }
                .buttonStyle(MainAction())
                .frame(maxWidth: .infinity)
                .disabled(goal == heater.goal)
                .opacity(goal == heater.goal ? 0.45 : 1)
                .sensoryFeedback(.success, trigger: heater.goal)
            }
        }
        .presentationDetents([.large])
    }

    private func step(_ name: String, _ icon: String, _ next: Double, _ can: Bool) -> some View {
        IconButton(name, icon: icon, size: 56, ground: .track) { withAnimation(Look.touch) { want = min(30, max(5, next)) } }
            .font(.title3.weight(.medium))
            .buttonRepeatBehavior(.enabled)
            .disabled(!can)
            .sensoryFeedback(.selection, trigger: want)
    }
}
