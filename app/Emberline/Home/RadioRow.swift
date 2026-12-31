import SwiftUI

/// My Radio, on or off with one touch.
struct RadioRow: View {
    var radio: Face.Radio
    var action: () -> Void

    var body: some View {
        Button(action: action) {
            HStack(spacing: 14) {
                Image(systemName: "dot.radiowaves.left.and.right")
                    .font(.body)
                    .foregroundStyle(radio.on ? .ground : .ink)
                    .frame(width: 44, height: 44)
                    .background(radio.on ? Color.ink : .track, in: .circle)
                VStack(alignment: .leading, spacing: 2) {
                    Text("My Radio").font(.subheadline.weight(.medium)).foregroundStyle(.ink)
                    Text(radio.about).font(.footnote).foregroundStyle(.quiet)
                }
                .multilineTextAlignment(.leading)
                Spacer(minLength: 0)
            }
            .padding(.horizontal, Look.edge)
            .padding(.vertical, 12)
        }
        .buttonStyle(RowButton())
        .accessibilityAddTraits(radio.on ? .isSelected : [])
    }
}
