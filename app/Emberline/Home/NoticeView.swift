import SwiftUI

/// Says for a moment what did not work, and what to do about it.
struct NoticeView: View {
    var notice: String
    var needsTailscale = false

    @Environment(\.openURL) private var openURL

    private var words: String { needsTailscale && !notice.isEmpty ? "Tailscale is off, so your home is out of reach. Turn it on, and this goes on by itself." : notice }

    var body: some View {
        ZStack {
            if !notice.isEmpty {
                VStack(spacing: 10) {
                    Text(words).font(.subheadline).foregroundStyle(.ink).multilineTextAlignment(.center)
                    if needsTailscale {
                        Button("Open Tailscale") { openURL(Tailnet.app) }.font(.subheadline.weight(.semibold)).tint(.ember)
                    }
                }
                .padding(.horizontal, 20)
                .padding(.vertical, 14)
                .background(.regularMaterial, in: .rect(cornerRadius: Look.card))
                .overlay { RoundedRectangle(cornerRadius: Look.card).strokeBorder(.ring) }
                .padding(Look.edge)
                .transition(.move(edge: .bottom).combined(with: .opacity))
            }
        }
        .animation(Look.touch, value: words)
        .onChange(of: words) { if !words.isEmpty { AccessibilityNotification.Announcement(words).post() } }
    }
}
