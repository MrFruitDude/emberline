import SwiftUI

/// What every card has: its name, the thing itself, one line about it, then its controls.
struct CardFrame<Stage: View, Controls: View>: View {
    var title: String
    var about: String
    var tone: Tone?
    @ViewBuilder var stage: Stage
    @ViewBuilder var controls: Controls

    @Environment(\.dismiss) private var dismiss

    var body: some View {
        ScrollView {
            VStack(spacing: 0) {
                Text(title)
                    .font(.title.weight(.semibold))
                    .multilineTextAlignment(.center)
                    .foregroundStyle(.ink)
                    .accessibilityAddTraits(.isHeader)
                    .padding(.horizontal, 48)
                stage
                HStack(spacing: 8) {
                    if let tone { Circle().fill(tone.colour).frame(width: 6, height: 6).accessibilityHidden(true) }
                    Text(about).multilineTextAlignment(.center)
                }
                .font(.footnote)
                .foregroundStyle(.quiet)
                .padding(.bottom, 24)
                VStack(alignment: .leading, spacing: 24) { controls }
            }
            .padding(.horizontal, 24)
            .padding(.vertical, 28)
            .frame(maxWidth: 480)
            .frame(maxWidth: .infinity)
        }
        .scrollBounceBehavior(.basedOnSize)
        .overlay(alignment: .topTrailing) {
            IconButton("Close", icon: "xmark", ink: .quiet, ground: .track) { dismiss() }
                .font(.subheadline.weight(.bold))
                .padding(12)
        }
        .presentationBackground(.card)
        .presentationDragIndicator(.hidden)
    }
}
