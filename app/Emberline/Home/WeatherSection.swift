import SwiftUI

/// The next 24 hours: one bar an hour, as high as it is warm, dark where it is wet.
struct WeatherSection: View {
    var weather: Face.Weather
    var store: HomeStore

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            Card(title: "Outside", aside: weather.aside) {
            } content: {
                Button { store.sheet = .page("weather") } label: {
                    HStack(alignment: .firstTextBaseline, spacing: 12) {
                        Text(weather.now).font(.system(size: 40, weight: .medium)).tracking(-1.8).monospacedDigit().foregroundStyle(.ink)
                        Text(weather.sky).font(.subheadline).foregroundStyle(.quiet)
                        Spacer(minLength: 0)
                        Chevron()
                    }
                    .padding(.horizontal, Look.row)
                    .padding(.vertical, 14)
                }
                .buttonStyle(RowButton())
                if !weather.bars.isEmpty {
                    HStack(alignment: .bottom, spacing: 3) {
                        ForEach(weather.bars) { bar in
                            RoundedRectangle(cornerRadius: 2)
                                .fill(bar.wet ? AnyShapeStyle(.ink.opacity(0.72)) : AnyShapeStyle(.ink.opacity(0.22)))
                                .frame(height: 72 * bar.height)
                        }
                    }
                    .frame(height: 72, alignment: .bottom)
                    .padding(.horizontal, Look.row)
                    .padding(.bottom, 20)
                    .accessibilityElement()
                    .accessibilityLabel("Temperature in the next 24 hours")
                    .accessibilityValue(weather.bars.map(\.about).joined(separator: ". "))
                }
                ForEach(weather.spells) { spell in
                    Hairline()
                    HStack(alignment: .firstTextBaseline) {
                        VStack(alignment: .leading, spacing: 2) {
                            Text(spell.sky).font(.subheadline.weight(.medium)).foregroundStyle(.ink)
                            Text(spell.when).font(.footnote).foregroundStyle(.quiet)
                        }
                        Spacer()
                        Text(spell.range).font(.subheadline).foregroundStyle(.ink)
                    }
                    .monospacedDigit()
                    .padding(.horizontal, Look.row)
                    .padding(.vertical, 12)
                    .accessibilityElement(children: .combine)
                }
            }
            Text("Weather from MET Norway").font(.footnote).foregroundStyle(.quiet).padding(.horizontal, 4)
        }
    }
}
