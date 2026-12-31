import SwiftUI

/// A row without a picture that opens a card.
struct LinkRow: View {
    var name: String
    var state: String
    var tone: Tone?
    var dim = false
    var open: () -> Void

    var body: some View {
        Button(action: open) {
            ThingRow(name: name, state: state, tone: tone, dim: dim) {
            } aside: {
                Chevron()
            }
            .padding(.leading, Look.row)
            .padding(.trailing, 14)
            .padding(.vertical, 12)
        }
        .buttonStyle(RowButton())
    }
}
