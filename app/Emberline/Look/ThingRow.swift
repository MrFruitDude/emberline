import SwiftUI

/// One thing: its picture, its name and its state.
struct ThingRow<Picture: View, Aside: View>: View {
    var name: String
    var state: String
    var tone: Tone?
    var dim = false
    @ViewBuilder var picture: Picture
    @ViewBuilder var aside: Aside

    var body: some View {
        HStack(spacing: 14) {
            picture.opacity(dim ? 0.45 : 1)
            VStack(alignment: .leading, spacing: 2) {
                Text(name).font(.subheadline.weight(.medium)).foregroundStyle(.ink)
                HStack(spacing: 6) {
                    if let tone {
                        Circle().fill(tone.colour).frame(width: 6, height: 6).accessibilityHidden(true)
                    }
                    Text(state).font(.footnote).monospacedDigit().foregroundStyle(.quiet)
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .multilineTextAlignment(.leading)
            aside
        }
        .animation(Look.touch, value: dim)
    }
}
