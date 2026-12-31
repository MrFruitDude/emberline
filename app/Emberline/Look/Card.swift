import SwiftUI

/// A small label, and one card whose rows are split by hairlines.
struct Card<Chips: View, Content: View>: View {
    var title: String
    var aside: String
    @ViewBuilder var chips: Chips
    @ViewBuilder var content: Content

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack(alignment: .firstTextBaseline) {
                Text(title).accessibilityAddTraits(.isHeader)
                Spacer(minLength: 16)
                Text(aside).monospacedDigit().multilineTextAlignment(.trailing)
            }
            .font(.footnote.weight(.medium))
            .foregroundStyle(.quiet)
            .padding(.horizontal, 4)
            chips
            VStack(spacing: 0) { content }
                .background(.card)
                .clipShape(.rect(cornerRadius: Look.card))
                .overlay { RoundedRectangle(cornerRadius: Look.card).strokeBorder(.ring) }
        }
    }
}

struct Hairline: View {
    @Environment(\.displayScale) private var scale
    var body: some View { Color.hairline.frame(height: 1 / scale) }
}
